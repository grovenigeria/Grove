/* eslint-disable @next/next/no-img-element */
import { ImageResponse } from "next/og";
import {
  GroveLogoWordmark,
  SHARE_CARD_FORMATS,
  getShareCardLayoutMetrics,
  getTitleFontSize,
  type ShareCardTemplateProps,
} from "@/lib/share-card-types";

const CREAM = "#FFF5E1";
const FOREST = "#12372A";
const MINT = "#7ED68B";
const GOLD = "#FFE27A";

export function renderPhotoTemplate({
  format,
  model,
  accent,
  assets,
  fonts,
  headers,
}: ShareCardTemplateProps): ImageResponse {
  const { width, height } = SHARE_CARD_FORMATS[format];
  const m = getShareCardLayoutMetrics("photo", format, model.kind);

  // =========================================================================
  // 1. OG LINK PREVIEW (1200 x 630) — Keep simple & readable when tiny
  // =========================================================================
  if (format === "og") {
    const ogHeadlineSize = Math.max(72, getTitleFontSize(model.headline, 80));
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            backgroundColor: accent.hex,
            color: accent.textHex,
          }}
        >
          {/* Left Column */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              width: "680px",
              height: "100%",
              padding: "44px 48px",
            }}
          >
            <GroveLogoWordmark fontSize={36} textColor={accent.textHex} />

            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div
                style={{
                  display: "flex",
                  fontFamily: "Fraunces, NotoSans",
                  fontWeight: 600,
                  fontSize: `${ogHeadlineSize}px`,
                  lineHeight: 1.02,
                  color: accent.textHex,
                  maxHeight: "330px",
                  overflow: "hidden",
                }}
              >
                {model.headline}
              </div>
              {model.caption ? (
                <div
                  style={{
                    display: "flex",
                    fontFamily: "Figtree, NotoSans",
                    fontSize: "24px",
                    fontWeight: 700,
                    color: accent.textHex,
                    opacity: 0.9,
                  }}
                >
                  {model.caption}
                </div>
              ) : null}
            </div>

            <span
              style={{
                fontFamily: "Figtree, NotoSans",
                fontSize: "26px",
                fontWeight: 700,
                color: accent.textHex,
              }}
            >
              {model.urlPath}
            </span>
          </div>

          {/* Right Column: Full-bleed Photo */}
          <div style={{ display: "flex", width: "520px", height: "100%" }}>
            <img
              src={assets.photoDataUri}
              alt=""
              width={520}
              height={630}
              style={{
                width: "520px",
                height: "630px",
                objectFit: "cover",
                objectPosition: "bottom center",
              }}
            />
          </div>
        </div>
      ),
      { width, height, headers, fonts }
    );
  }

  // =========================================================================
  // 2. SQUARE (1080 x 1080) & 3. STORY (1080 x 1920) — Full-Bleed Photo + Accent Fade
  // =========================================================================
  const isStory = format === "story";
  const headlineSize = isStory
    ? getTitleFontSize(model.headline, 82)
    : getTitleFontSize(model.headline, 54);
  const bottomTextColor = CREAM;

  const progressText = model.goalReached
    ? "Goal reached"
    : model.deadlineLabel
      ? `${model.goalPercent}% of goal · ${model.deadlineLabel}`
      : `${model.goalPercent}% of goal`;

  return new ImageResponse(
    (
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: accent.hex,
        }}
      >
        {/* Background Full-Bleed Photo */}
        <img
          src={assets.photoDataUri}
          alt=""
          width={width}
          height={height}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: `${width}px`,
            height: `${height}px`,
            objectFit: "cover",
            objectPosition: "bottom center",
          }}
        />

        {/* Top-left Grove Logo on dark-green pill (readable over any photo) */}
        <div
          style={{
            position: "relative",
            display: "flex",
            padding: isStory ? "56px 56px 0 56px" : "36px 40px 0 40px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              backgroundColor: FOREST,
              border: `3px solid ${CREAM}`,
              borderRadius: "999px",
              padding: isStory ? "12px 26px" : "8px 20px",
            }}
          >
            <GroveLogoWordmark fontSize={isStory ? 44 : 34} textColor={CREAM} />
          </div>
        </div>

        {/* Tall Bottom Accent Fade Carrying Content */}
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            gap: isStory ? "20px" : "12px",
            padding: isStory ? "320px 56px 52px 56px" : "190px 44px 34px 44px",
            background: `linear-gradient(180deg, rgba(${accent.rgb}, 0) 0%, rgba(${accent.rgb}, 0.88) 32%, ${accent.hex} 58%)`,
            color: bottomTextColor,
          }}
        >
          {/* Support Avatar Circle */}
          {model.kind === "support" ? (
            <div style={{ display: "flex", alignItems: "center" }}>
              {assets.avatarDataUri ? (
                <img
                  src={assets.avatarDataUri}
                  alt=""
                  width={isStory ? 176 : 104}
                  height={isStory ? 176 : 104}
                  style={{
                    width: `${isStory ? 176 : 104}px`,
                    height: `${isStory ? 176 : 104}px`,
                    borderRadius: "999px",
                    border: `4px solid ${CREAM}`,
                    objectFit: "cover",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: `${isStory ? 156 : 96}px`,
                    height: `${isStory ? 156 : 96}px`,
                    borderRadius: "999px",
                    border: `4px solid ${CREAM}`,
                    backgroundColor: accent.buttonHex,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: "Caprasimo",
                    fontSize: `${isStory ? 72 : 44}px`,
                    color: accent.buttonTextHex,
                  }}
                >
                  {model.ownerInitial}
                </div>
              )}
            </div>
          ) : null}

          {/* Kicker + Headline + Optional Caption */}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <span
              style={{
                fontFamily: "Figtree, NotoSans",
                fontSize: `${m.kickerSize}px`,
                fontWeight: 700,
                color: MINT,
              }}
            >
              {model.kindUpperLabel}
            </span>
            <div
              style={{
                display: "flex",
                fontFamily: "Fraunces, NotoSans",
                fontWeight: 600,
                fontSize: `${headlineSize}px`,
                lineHeight: 1.04,
                color: bottomTextColor,
                maxHeight: isStory ? "184px" : "118px",
                overflow: "hidden",
              }}
            >
              {model.headline}
            </div>
            {model.caption ? (
              <div
                style={{
                  display: "flex",
                  fontFamily: "Figtree, NotoSans",
                  fontSize: `${m.captionSize}px`,
                  fontWeight: 700,
                  color: bottomTextColor,
                  opacity: 0.92,
                }}
              >
                {model.caption}
              </div>
            ) : null}
          </div>

          {/* Fundraiser Progress */}
          {model.kind === "fundraiser" ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: isStory ? "10px" : "6px",
                width: "100%",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontFamily: "Figtree, NotoSans",
                  fontSize: `${m.fundraiserPercentSize}px`,
                  fontWeight: 700,
                  color: bottomTextColor,
                }}
              >
                <span>{progressText}</span>
              </div>
              <div
                style={{
                  display: "flex",
                  width: "100%",
                  height: isStory ? "22px" : "16px",
                  borderRadius: "999px",
                  backgroundColor: "rgba(255, 245, 225, 0.28)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${Math.max(4, model.goalPercent)}%`,
                    height: "100%",
                    backgroundColor: MINT,
                    borderRadius: "999px",
                  }}
                />
              </div>
              {model.raisedOfGoalLabel ? (
                <div
                  style={{
                    display: "flex",
                    fontFamily: "Figtree, NotoSans",
                    fontSize: isStory ? "30px" : "18px",
                    fontWeight: 700,
                    color: bottomTextColor,
                    opacity: 0.95,
                  }}
                >
                  {model.raisedOfGoalLabel}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Link + QR */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              gap: "20px",
            }}
          >
            <span
              style={{
                fontFamily: "Figtree, NotoSans",
                fontSize: `${m.linkSize}px`,
                fontWeight: 700,
                color: bottomTextColor,
              }}
            >
              {model.urlPath}
            </span>
            {assets.qrDataUri ? (
              <div
                style={{
                  display: "flex",
                  padding: "10px",
                  backgroundColor: "#FFFFFF",
                  borderRadius: "16px",
                }}
              >
                <img
                  src={assets.qrDataUri}
                  alt=""
                  width={m.qrSize}
                  height={m.qrSize}
                  style={{ width: `${m.qrSize}px`, height: `${m.qrSize}px` }}
                />
              </div>
            ) : null}
          </div>

          {/* CTA Button */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "100%",
              backgroundColor: model.statusBanner ? GOLD : accent.buttonHex,
              borderRadius: "999px",
              padding: isStory ? "22px 32px" : "14px 24px",
            }}
          >
            <span
              style={{
                fontFamily: "Figtree, NotoSans",
                fontWeight: 700,
                fontSize: `${m.buttonSize}px`,
                color: model.statusBanner ? FOREST : accent.buttonTextHex,
                lineHeight: 1.05,
              }}
            >
              {model.ctaText}
            </span>
          </div>
        </div>
      </div>
    ),
    { width, height, headers, fonts }
  );
}
