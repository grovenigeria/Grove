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
const TANGERINE = "#FF6B35";
const MINT = "#7ED68B";
const GOLD = "#FFE27A";

export function renderBlocksTemplate({
  format,
  model,
  accent,
  assets,
  fonts,
  headers,
}: ShareCardTemplateProps): ImageResponse {
  const { width, height } = SHARE_CARD_FORMATS[format];
  const m = getShareCardLayoutMetrics("blocks", format, model.kind);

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
            backgroundColor: CREAM,
          }}
        >
          {/* Left Column */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              width: "700px",
              height: "100%",
              backgroundColor: accent.hex,
              color: accent.textHex,
              padding: "44px 48px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <GroveLogoWordmark fontSize={36} textColor={accent.textHex} />
              <span
                style={{
                  fontFamily: "Figtree, NotoSans",
                  fontSize: "20px",
                  fontWeight: 700,
                  color: MINT,
                  letterSpacing: "0.08em",
                }}
              >
                {model.kindUpperLabel}
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div
                style={{
                  display: "flex",
                  fontFamily: "Caprasimo, NotoSans",
                  fontSize: `${ogHeadlineSize}px`,
                  lineHeight: 1.02,
                  color: accent.textHex,
                  maxHeight: "320px",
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
                    opacity: 0.88,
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

          {/* Right Column: Photo */}
          <div
            style={{
              display: "flex",
              width: "500px",
              height: "100%",
              padding: "28px",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: CREAM,
            }}
          >
            <img
              src={assets.photoDataUri}
              alt=""
              width={444}
              height={574}
              style={{
                width: "444px",
                height: "574px",
                objectFit: "cover",
                objectPosition: "bottom center",
                borderRadius: "28px",
                border: `4px solid ${FOREST}`,
              }}
            />
          </div>
        </div>
      ),
      { width, height, headers, fonts }
    );
  }

  const footerBg = model.statusBanner
    ? GOLD
    : accent.id === "tangerine"
      ? FOREST
      : TANGERINE;
  const footerText = model.statusBanner ? FOREST : CREAM;

  const progressText = model.goalReached
    ? "Goal reached"
    : model.deadlineLabel
      ? `${model.goalPercent}% of goal · ${model.deadlineLabel}`
      : `${model.goalPercent}% of goal`;

  // =========================================================================
  // 2. SQUARE (1080 x 1080) — 30% header / 45% middle / 25% footer
  // =========================================================================
  if (format === "square") {
    const sqHeadlineSize = getTitleFontSize(model.headline, 80);
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            backgroundColor: CREAM,
          }}
        >
          {/* Header 30% (324px) */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              height: `${m.headerHeight}px`,
              width: "100%",
              backgroundColor: accent.hex,
              color: accent.textHex,
              padding: "24px 48px",
              gap: "12px",
            }}
          >
            <GroveLogoWordmark fontSize={44} textColor={accent.textHex} />
            <span
              style={{
                fontFamily: "Figtree, NotoSans",
                fontSize: `${m.kickerSize}px`,
                fontWeight: 700,
                color: MINT,
                letterSpacing: "0.08em",
              }}
            >
              {model.kindUpperLabel}
            </span>
            <div
              style={{
                display: "flex",
                textAlign: "center",
                justifyContent: "center",
                fontFamily: "Caprasimo, NotoSans",
                fontSize: `${sqHeadlineSize}px`,
                lineHeight: 1.06,
                color: accent.textHex,
                maxHeight: "170px",
                overflow: "hidden",
              }}
            >
              {model.headline}
            </div>
          </div>

          {/* Cream Middle 45% (486px): Photo on left + Link/QR/Progress on right */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              height: `${m.middleHeight}px`,
              width: "100%",
              backgroundColor: CREAM,
              padding: "24px 48px",
              gap: "36px",
            }}
          >
            {/* Photo Shape */}
            {model.kind === "gift" ? (
              <div
                style={{
                  display: "flex",
                  width: `${m.photoW}px`,
                  height: `${m.photoH}px`,
                  border: `4px solid ${FOREST}`,
                  borderTopLeftRadius: `${Math.round(m.photoW / 2)}px`,
                  borderTopRightRadius: `${Math.round(m.photoW / 2)}px`,
                  borderBottomLeftRadius: "36px",
                  borderBottomRightRadius: "36px",
                  padding: "11px",
                  backgroundColor: CREAM,
                }}
              >
                <img
                  src={assets.photoDataUri}
                  alt=""
                  width={m.photoW - 30}
                  height={m.photoH - 30}
                  style={{
                    width: `${m.photoW - 30}px`,
                    height: `${m.photoH - 30}px`,
                    objectFit: "cover",
                    objectPosition: "bottom center",
                    borderTopLeftRadius: `${Math.round((m.photoW - 30) / 2)}px`,
                    borderTopRightRadius: `${Math.round((m.photoW - 30) / 2)}px`,
                    borderBottomLeftRadius: "24px",
                    borderBottomRightRadius: "24px",
                  }}
                />
              </div>
            ) : model.kind === "support" ? (
              <div
                style={{
                  display: "flex",
                  width: "400px",
                  height: "400px",
                  borderRadius: "999px",
                  border: `16px solid ${MINT}`,
                  overflow: "hidden",
                }}
              >
                <img
                  src={assets.photoDataUri}
                  alt=""
                  width={368}
                  height={368}
                  style={{
                    width: "368px",
                    height: "368px",
                    objectFit: "cover",
                    objectPosition: "bottom center",
                  }}
                />
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  width: `${m.photoW}px`,
                  height: `${m.photoH}px`,
                  borderRadius: "36px",
                  overflow: "hidden",
                }}
              >
                <img
                  src={assets.photoDataUri}
                  alt=""
                  width={m.photoW}
                  height={m.photoH}
                  style={{
                    width: `${m.photoW}px`,
                    height: `${m.photoH}px`,
                    objectFit: "cover",
                    objectPosition: "bottom center",
                  }}
                />
              </div>
            )}

            {/* Right Info + QR */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                flex: 1,
                height: "100%",
                padding: "12px 0",
              }}
            >
              {model.kind === "fundraiser" ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  <div
                    style={{
                      display: "flex",
                      width: "100%",
                      height: "20px",
                      borderRadius: "999px",
                      backgroundColor: "#E5ECD8",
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
                  <span
                    style={{
                      fontFamily: "Figtree, NotoSans",
                      fontSize: `${m.fundraiserPercentSize}px`,
                      fontWeight: 700,
                      color: FOREST,
                    }}
                  >
                    {progressText}
                  </span>
                  {model.raisedOfGoalLabel ? (
                    <span
                      style={{
                        fontFamily: "Figtree, NotoSans",
                        fontSize: "30px",
                        fontWeight: 700,
                        color: FOREST,
                      }}
                    >
                      {model.raisedOfGoalLabel}
                    </span>
                  ) : null}
                </div>
              ) : (
                <span
                  style={{
                    fontFamily: "Figtree, NotoSans",
                    fontSize: `${m.descriptionSize}px`,
                    color: FOREST,
                    lineHeight: 1.3,
                  }}
                >
                  {model.caption ?? model.subCopy}
                </span>
              )}

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "16px",
                }}
              >
                <span
                  style={{
                    fontFamily: "Figtree, NotoSans",
                    fontSize: `${m.linkSize}px`,
                    fontWeight: 700,
                    color: FOREST,
                  }}
                >
                  {model.urlPath}
                </span>
                {assets.qrDataUri ? (
                  <img
                    src={assets.qrDataUri}
                    alt=""
                    width={m.qrSize}
                    height={m.qrSize}
                    style={{ width: `${m.qrSize}px`, height: `${m.qrSize}px` }}
                  />
                ) : null}
              </div>
            </div>
          </div>

          {/* Footer 25% (270px) */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              height: `${m.footerHeight}px`,
              width: "100%",
              backgroundColor: footerBg,
              padding: "0 48px",
              gap: "16px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "100%",
                height: "108px",
                border: `4px solid ${footerText}`,
                borderRadius: "24px",
              }}
            >
              <span
                style={{
                  fontFamily: "Figtree, NotoSans",
                  fontSize: `${m.buttonSize}px`,
                  fontWeight: 700,
                  color: footerText,
                }}
              >
                {model.ctaText}
              </span>
            </div>
            <span
              style={{
                fontFamily: "Figtree, NotoSans",
                fontSize: `${m.creditSize}px`,
                color: footerText,
                opacity: 0.85,
              }}
            >
              {`${model.urlPath} • Powered by Grove`}
            </span>
          </div>
        </div>
      ),
      { width, height, headers, fonts }
    );
  }

  // =========================================================================
  // 3. STORY (1080 x 1920) — Exact 33% (634) / 50% (960) / 17% (326) full bleed
  // =========================================================================
  const storyHeadlineSize = getTitleFontSize(model.headline, 112);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: CREAM,
        }}
      >
        {/* A) HEADER BLOCK: top 33% (634px) */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "flex-start",
            height: `${m.headerHeight}px`,
            width: "100%",
            backgroundColor: accent.hex,
            color: accent.textHex,
            paddingTop: model.kind === "support" ? "58px" : "104px",
            paddingLeft: "64px",
            paddingRight: "64px",
            gap: model.kind === "support" ? "22px" : "36px",
          }}
        >
          <GroveLogoWordmark fontSize={70} textColor={accent.textHex} />
          <span
            style={{
              fontFamily: "Figtree, NotoSans",
              fontSize: `${m.kickerSize}px`,
              fontWeight: 700,
              color: MINT,
              letterSpacing: "0.08em",
            }}
          >
            {model.kindUpperLabel}
          </span>
          <div
            style={{
              display: "flex",
              textAlign: "center",
              justifyContent: "center",
              fontFamily: "Caprasimo, NotoSans",
              fontSize: `${storyHeadlineSize}px`,
              lineHeight: 1.08,
              color: accent.textHex,
              maxHeight: "248px",
              overflow: "hidden",
            }}
          >
            {model.headline}
          </div>
          {model.caption && model.kind !== "support" ? (
            <div
              style={{
                display: "flex",
                textAlign: "center",
                fontFamily: "Figtree, NotoSans",
                fontSize: `${m.captionSize}px`,
                fontWeight: 700,
                color: accent.textHex,
                opacity: 0.9,
              }}
            >
              {model.caption}
            </div>
          ) : null}
        </div>

        {/* B) CREAM MIDDLE: 50% (960px) */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
            height: `${m.middleHeight}px`,
            width: "100%",
            backgroundColor: CREAM,
            paddingTop: model.kind === "support" ? "0px" : "55px",
            paddingBottom: "36px",
          }}
        >
          {/* Photo Shape */}
          {model.kind === "gift" ? (
            <div
              style={{
                display: "flex",
                width: `${m.photoW}px`,
                height: `${m.photoH}px`,
                border: `4px solid ${FOREST}`,
                borderTopLeftRadius: "267px",
                borderTopRightRadius: "267px",
                borderBottomLeftRadius: "40px",
                borderBottomRightRadius: "40px",
                padding: "13px",
                backgroundColor: CREAM,
              }}
            >
              <img
                src={assets.photoDataUri}
                alt=""
                width={500}
                height={575}
                style={{
                  width: "500px",
                  height: "575px",
                  objectFit: "cover",
                  objectPosition: "bottom center",
                  borderTopLeftRadius: "250px",
                  borderTopRightRadius: "250px",
                  borderBottomLeftRadius: "27px",
                  borderBottomRightRadius: "27px",
                }}
              />
            </div>
          ) : model.kind === "support" ? (
            <div
              style={{
                display: "flex",
                width: `${m.photoW}px`,
                height: `${m.photoH}px`,
                marginTop: "-230px",
                borderRadius: "999px",
                border: `22px solid ${MINT}`,
                overflow: "hidden",
                backgroundColor: CREAM,
              }}
            >
              <img
                src={assets.photoDataUri}
                alt=""
                width={596}
                height={596}
                style={{
                  width: "596px",
                  height: "596px",
                  objectFit: "cover",
                  objectPosition: "bottom center",
                }}
              />
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                width: "880px",
                gap: "24px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  width: "880px",
                  height: "480px",
                  borderTopLeftRadius: "60px",
                  borderTopRightRadius: "60px",
                  borderBottomLeftRadius: "24px",
                  borderBottomRightRadius: "24px",
                  overflow: "hidden",
                }}
              >
                <img
                  src={assets.photoDataUri}
                  alt=""
                  width={880}
                  height={480}
                  style={{
                    width: "880px",
                    height: "480px",
                    objectFit: "cover",
                    objectPosition: "bottom center",
                  }}
                />
              </div>

              {/* Fundraiser Progress */}
              <div style={{ display: "flex", flexDirection: "column", width: "100%", gap: "12px" }}>
                <div
                  style={{
                    display: "flex",
                    width: "100%",
                    height: "24px",
                    borderRadius: "999px",
                    backgroundColor: "#E5ECD8",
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
                <span
                  style={{
                    fontFamily: "Figtree, NotoSans",
                    fontSize: `${m.fundraiserPercentSize}px`,
                    fontWeight: 700,
                    color: FOREST,
                  }}
                >
                  {progressText}
                </span>
                {model.raisedOfGoalLabel ? (
                  <span
                    style={{
                      fontFamily: "Figtree, NotoSans",
                      fontSize: "36px",
                      fontWeight: 700,
                      color: FOREST,
                    }}
                  >
                    {model.raisedOfGoalLabel}
                  </span>
                ) : null}
              </div>
            </div>
          )}

          {/* LINK ROW: ~190px tall, 64px side padding, 165px QR without border box */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              height: "190px",
              paddingLeft: "64px",
              paddingRight: "64px",
              gap: "32px",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", flex: 1 }}>
              <span
                style={{
                  fontFamily: "Figtree, NotoSans",
                  fontSize: `${m.linkSize}px`,
                  fontWeight: 700,
                  color: FOREST,
                }}
              >
                {model.urlPath}
              </span>
              {model.kind !== "fundraiser" ? (
                <span
                  style={{
                    fontFamily: "Figtree, NotoSans",
                    fontSize: `${m.descriptionSize}px`,
                    color: FOREST,
                    lineHeight: 1.25,
                  }}
                >
                  {model.subCopy}
                </span>
              ) : null}
            </div>

            {assets.qrDataUri ? (
              <img
                src={assets.qrDataUri}
                alt=""
                width={m.qrSize}
                height={m.qrSize}
                style={{ width: `${m.qrSize}px`, height: `${m.qrSize}px` }}
              />
            ) : null}
          </div>
        </div>

        {/* C) FOOTER BLOCK: bottom 17% (326px) */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            height: `${m.footerHeight}px`,
            width: "100%",
            backgroundColor: footerBg,
            paddingLeft: "64px",
            paddingRight: "64px",
            gap: "24px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "100%",
              height: "128px",
              border: `4px solid ${footerText}`,
              borderRadius: "24px",
            }}
          >
            <span
              style={{
                fontFamily: "Figtree, NotoSans",
                fontSize: `${m.buttonSize}px`,
                fontWeight: 700,
                color: footerText,
              }}
            >
              {model.ctaText}
            </span>
          </div>
          <span
            style={{
              fontFamily: "Figtree, NotoSans",
              fontSize: `${m.creditSize}px`,
              color: footerText,
              opacity: 0.85,
            }}
          >
            {`${model.urlPath} • Powered by Grove`}
          </span>
        </div>
      </div>
    ),
    { width, height, headers, fonts }
  );
}
