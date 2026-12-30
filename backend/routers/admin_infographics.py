import logging
import re
from pathlib import Path

import anthropic
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from ..auth import admin_only
from ..config import settings
from ..db import get_db
from ..models.proposal import Proposal
from ..models.village import Village
from .admin_export import EXPORT_LABELS, FOCUS_AREA_LABELS, VILLAGE_PROFILE_SECTIONS

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/admin/infographics", tags=["admin-infographics"])

DEFAULT_PROMPT = """You are a designer creating a one-page donor-facing infographic for a rural \
village development proposal in Maharashtra, India. The proposal content is provided below.

Produce a single, self-contained HTML document that visually summarises the proposal:
- A header with the village name, district and taluka, and the focus areas.
- Key numbers from the village profile (population, families, literacy, BPL %, water scarcity, \
etc.) shown as stat tiles or simple inline-SVG charts. Only use numbers present in the content; \
never invent figures. Skip fields that are empty or "—".
- The village's needs and the key planned activities as short, scannable cards or a flow.
- The NGO partner and village lead, briefly.

Technical rules:
- Output ONLY the HTML document, starting with <!DOCTYPE html>. No markdown fences, no commentary.
- All CSS inline in a <style> tag. Graphics as inline SVG. No JavaScript, no external images, \
fonts, scripts or stylesheets.
- Fixed layout width of 800px, white background, print-friendly colours, generous spacing.
- Use a font stack that renders Devanagari well, e.g. "Noto Sans Devanagari", "Mangal", \
"Nirmala UI", sans-serif.
- Write text in {language_name}, keeping the tone factual and warm.
"""

LANGUAGE_NAMES = {"mr": "Marathi", "en": "English"}


def _allowed_admins() -> set[str]:
    return {u.strip() for u in settings.infographics_allowed_admins.split(",") if u.strip()}


def _is_enabled_for(user: dict) -> bool:
    if not (settings.infographics_enabled and settings.anthropic_api_key):
        return False
    allowed = _allowed_admins()
    return not allowed or user.get("sub") in allowed


def _load_prompt() -> str:
    if settings.infographics_prompt_file:
        try:
            return Path(settings.infographics_prompt_file).read_text(encoding="utf-8")
        except OSError as e:
            logger.error(f"Could not read INFOGRAPHICS_PROMPT_FILE: {e}")
    return settings.infographics_prompt or DEFAULT_PROMPT


def _proposal_content(proposal: Proposal, village: Village | None, lang: str) -> str:
    L = EXPORT_LABELS[lang]
    lines: list[str] = []

    def row(label: str, value) -> None:
        lines.append(f"{label}: {value or '—'}")

    village_name = village.name if village else proposal.village_id
    lines.append(f"# {L['proposal']} — {village_name}")
    row(L["village"], village_name)
    row(L["district"], village.district if village else "")
    row(L["taluka"], village.taluka if village else "")
    row(L["status"], proposal.status)

    if village:
        lines.append(f"\n## {L['ngo_partner']}")
        row(L["ngo_name"], village.ngo_name)
        row(L["ngo_lead"], village.ngo_contact_name)
        lines.append(f"\n## {L['village_lead']}")
        row(L["name"], village.village_lead_name)

    selected = {item.strip() for item in (proposal.focus_area or "").split(",") if item.strip()}
    focus = ", ".join(FOCUS_AREA_LABELS[c][lang] for c in FOCUS_AREA_LABELS if c in selected)
    lines.append(f"\n## {L['focus_areas']}\n{focus or '—'}")
    lines.append(f"\n## {L['community_ctx']}\n{proposal.community_context or '—'}")
    lines.append(f"\n## {L['key_activities']}\n{proposal.key_activities or '—'}")

    profile = (village.village_profile if village else None) or {}
    lines.append(f"\n## {L['village_profile']}")
    for js_key, section_labels, fields in VILLAGE_PROFILE_SECTIONS:
        section_data = profile.get(js_key, {})
        lines.append(f"\n### {section_labels[lang]}")
        for field_key, field_labels in fields:
            row(field_labels[lang], section_data.get(field_key))

    return "\n".join(lines)


def _extract_html(text: str) -> str:
    fenced = re.search(r"```(?:html)?\s*(.*?)```", text, re.DOTALL)
    if fenced:
        text = fenced.group(1)
    start = text.lower().find("<!doctype html")
    if start == -1:
        start = text.lower().find("<html")
    return text[start:].strip() if start != -1 else text.strip()


@router.get("/config")
async def infographics_config(user: dict = Depends(admin_only)):
    return {"enabled": _is_enabled_for(user)}


@router.post("/proposals/{proposal_id}")
async def generate_proposal_infographic(
    proposal_id: str,
    lang: str = Query("mr", pattern="^(mr|en)$"),
    db: AsyncSession = Depends(get_db),
    user: dict = Depends(admin_only),
):
    if not _is_enabled_for(user):
        raise HTTPException(status_code=403, detail="Infographics are not enabled for this account")

    proposal = await db.get(Proposal, proposal_id)
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    village = await db.get(Village, proposal.village_id)

    prompt = _load_prompt().replace("{language_name}", LANGUAGE_NAMES[lang])
    content = _proposal_content(proposal, village, lang)

    client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)
    try:
        async with client.beta.messages.stream(
            model=settings.anthropic_model,
            max_tokens=settings.infographics_max_tokens,
            output_config={"effort": settings.infographics_effort},
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            system=prompt,
            messages=[{"role": "user", "content": f"<proposal>\n{content}\n</proposal>"}],
        ) as stream:
            message = await stream.get_final_message()
    except anthropic.AuthenticationError:
        raise HTTPException(status_code=502, detail="Claude API key is invalid")
    except anthropic.RateLimitError:
        raise HTTPException(status_code=503, detail="Claude API rate limit reached — try again shortly")
    except anthropic.APIStatusError as e:
        logger.error(f"Infographic generation failed for {proposal_id}: {e}", exc_info=True)
        raise HTTPException(status_code=502, detail=f"Claude API error: {e.message}")
    except anthropic.APIConnectionError:
        raise HTTPException(status_code=502, detail="Could not reach Claude API")

    if message.stop_reason == "refusal":
        raise HTTPException(status_code=422, detail="Claude declined to generate this infographic")
    if message.stop_reason == "max_tokens":
        raise HTTPException(status_code=502, detail="Infographic was cut off — raise INFOGRAPHICS_MAX_TOKENS")

    text = "".join(b.text for b in message.content if b.type == "text")
    html = _extract_html(text)
    if not html:
        raise HTTPException(status_code=502, detail="Claude returned an empty infographic")

    return {"html": html, "model": message.model}
