"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { ui } from "@/lib/ui";
import { useT } from "@/lib/locale";
import { INTRODUCE_JOINER_NOW, partyNoteDisplay } from "@/lib/i18n/session-note-display";
import { SessionBanner, bannerButtonClass } from "@/app/campaigns/[campaignId]/SessionBanner";

// Lead-only banner after a mid-game joiner creates their character: write
// the introduction as a Direct, or let the DM improvise one now.
export function NewAdventurerBanner({
  campaignId,
  text,
  onWriteIntro,
  onDismiss,
}: {
  campaignId: string;
  text: string;
  onWriteIntro: () => void;
  onDismiss: () => void;
}) {
  const t = useT();
  const [sending, setSending] = useState(false);

  async function letDmIntroduce() {
    if (sending) {
      return;
    }
    setSending(true);
    try {
      await fetch(`/api/campaigns/${campaignId}/lead-note`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: INTRODUCE_JOINER_NOW,
        }),
      });
      onDismiss();
    } finally {
      setSending(false);
    }
  }

  return (
    <SessionBanner
      glyph="system-party"
      title={t("A new adventurer")}
      actions={
        <>
          <button type="button" onClick={onWriteIntro} className={bannerButtonClass(true)}>
            {t("Write intro")}
          </button>
          <button
            type="button"
            onClick={letDmIntroduce}
            disabled={sending}
            className={bannerButtonClass()}
          >
            {t("Let the GM do it")}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            title={t("Dismiss new adventurer notice")}
            aria-label={t("Dismiss new adventurer notice")}
            className={cn(ui.iconAction, "opacity-100")}
          >
            <X className="size-4" />
          </button>
        </>
      }
    >
      <span className="block sm:truncate">{partyNoteDisplay(text, t.locale)}</span>
    </SessionBanner>
  );
}
