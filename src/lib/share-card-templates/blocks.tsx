/* eslint-disable @next/next/no-img-element */
import { ImageResponse } from "next/og";
import {
  GroveLogoWordmark,
  SHARE_CARD_FORMATS,
  STORY_BLOCKS_LAYOUT,
  getShareCardLayoutMetrics,
  getTitleFontSize,
  type ShareCardTemplateProps,
} from "@/lib/share-card-types";

const CREAM = "#FFF5E1";
const FOREST = "#12372A";
const TANGERINE = "#FF6B35";
const MINT = "#7ED68B";
const TRACK_MINT = "#DDEFD9";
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
  // 1. OG LINK PREVIEW (1200 x 630)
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
              <GroveLogoWordmark fontSize={40} textColor={accent.textHex} />
              <span
                style={{
                  fontFamily: "Figtree, NotoSans",
                  fontSize: "20px",
                  fontWeight: 700,
                  color: MINT,
                  letterSpacing: "0.12em",
                }}
              >
                {model.kindUpperLabel}
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div
                style={{
                  display: "flex",
                  fontFamily: "Fraunces, NotoSans",
                  fontWeight: 600,
                  fontSize: `${ogHeadlineSize}px`,
                  lineHeight: 1.12,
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
                    fontWeight: 400,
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

  const footerBg = model.statusBanner ? GOLD : TANGERINE;
  const footerText = model.statusBanner ? FOREST : CREAM;

  const progressText = model.goalReached
    ? "Goal reached"
    : model.deadlineLabel
      ? `${model.goalPercent}% of goal • ${model.deadlineLabel}`
      : `${model.goalPercent}% of goal`;

  // =========================================================================
  // 2. SQUARE (1080 x 1080) — 30% header / 45% middle / 25% footer
  // =========================================================================
  if (format === "square") {
    const sqHeadlineSize = getTitleFontSize(model.headline, 74);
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
              height: "324px",
              width: "100%",
              backgroundColor: accent.hex,
              color: accent.textHex,
              padding: "20px 48px",
              gap: "12px",
            }}
          >
            <GroveLogoWordmark fontSize={46} textColor={accent.textHex} />
            <span
              style={{
                fontFamily: "Figtree, NotoSans",
                fontSize: "30px",
                fontWeight: 700,
                color: MINT,
                letterSpacing: "0.12em",
              }}
            >
              {model.kindUpperLabel}
            </span>
            <div
              style={{
                display: "flex",
                textAlign: "center",
                justifyContent: "center",
                fontFamily: "Fraunces, NotoSans",
                fontWeight: 600,
                fontSize: `${sqHeadlineSize}px`,
                lineHeight: 1.12,
                color: accent.textHex,
                maxHeight: "170px",
                overflow: "hidden",
              }}
            >
              {model.headline}
            </div>
          </div>

          {/* Cream Middle 45% (486px): Photo left (x=64), Right column x=520..1016 */}
          <div
            style={{
              position: "relative",
              display: "flex",
              height: "486px",
              width: "100%",
              backgroundColor: CREAM,
            }}
          >
            {/* Left Photo Shape (x=64, vertically centred in 486px) */}
            {model.kind === "gift" ? (
              <div
                style={{
                  position: "absolute",
                  left: "64px",
                  top: "33px",
                  display: "flex",
                  width: "400px",
                  height: "420px",
                  border: `4px solid ${FOREST}`,
                  borderTopLeftRadius: "200px",
                  borderTopRightRadius: "200px",
                  borderBottomLeftRadius: "36px",
                  borderBottomRightRadius: "36px",
                  padding: "11px",
                  backgroundColor: CREAM,
                }}
              >
                <img
                  src={assets.photoDataUri}
                  alt=""
                  width={370}
                  height={390}
                  style={{
                    width: "370px",
                    height: "390px",
                    objectFit: "cover",
                    objectPosition: "bottom center",
                    borderTopLeftRadius: "185px",
                    borderTopRightRadius: "185px",
                    borderBottomLeftRadius: "24px",
                    borderBottomRightRadius: "24px",
                  }}
                />
              </div>
            ) : model.kind === "support" ? (
              <div
                style={{
                  position: "absolute",
                  left: "64px",
                  top: "38px",
                  display: "flex",
                  width: "410px",
                  height: "410px",
                  borderRadius: "999px",
                  border: `16px solid ${MINT}`,
                  padding: "6px",
                  backgroundColor: CREAM,
                }}
              >
                <img
                  src={assets.photoDataUri}
                  alt=""
                  width={366}
                  height={366}
                  style={{
                    width: "366px",
                    height: "366px",
                    borderRadius: "999px",
                    objectFit: "cover",
                    objectPosition: "bottom center",
                  }}
                />
              </div>
            ) : (
              <div
                style={{
                  position: "absolute",
                  left: "64px",
                  top: "43px",
                  display: "flex",
                  width: "416px",
                  height: "400px",
                  borderTopLeftRadius: "64px",
                  borderTopRightRadius: "64px",
                  borderBottomLeftRadius: "28px",
                  borderBottomRightRadius: "28px",
                  overflow: "hidden",
                }}
              >
                <img
                  src={assets.photoDataUri}
                  alt=""
                  width={416}
                  height={400}
                  style={{
                    width: "416px",
                    height: "400px",
                    objectFit: "cover",
                    objectPosition: "bottom center",
                  }}
                />
              </div>
            )}

            {/* Right Column (x=520..1016): one vertically centred stack */}
            <div
              style={{
                position: "absolute",
                left: "520px",
                top: "0px",
                width: "496px",
                height: "486px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                alignItems: "flex-start",
                gap: "14px",
              }}
            >
              <span
                style={{
                  fontFamily: "Figtree, NotoSans",
                  fontSize: "52px",
                  fontWeight: 700,
                  color: FOREST,
                  lineHeight: 1.1,
                }}
              >
                {model.urlPath}
              </span>

              {model.kind === "fundraiser" ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}>
                  <div
                    style={{
                      display: "flex",
                      width: "100%",
                      height: "22px",
                      borderRadius: "999px",
                      backgroundColor: TRACK_MINT,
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
                      fontSize: "32px",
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
                        fontSize: "26px",
                        fontWeight: 400,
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
                    fontSize: "36px",
                    fontWeight: 400,
                    color: FOREST,
                    lineHeight: 1.22,
                    maxHeight: "90px",
                    overflow: "hidden",
                  }}
                >
                  {model.caption ?? model.subCopy}
                </span>
              )}

              {assets.qrDataUri ? (
                <img
                  src={assets.qrDataUri}
                  alt=""
                  width={model.kind === "fundraiser" ? 156 : 190}
                  height={model.kind === "fundraiser" ? 156 : 190}
                  style={{
                    width: `${model.kind === "fundraiser" ? 156 : 190}px`,
                    height: `${model.kind === "fundraiser" ? 156 : 190}px`,
                  }}
                />
              ) : null}
            </div>
          </div>

          {/* Footer 25% (270px) */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              height: "270px",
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
                  fontSize: "38px",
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
                fontSize: "30px",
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
  // 3. STORY (1080 x 1920) — Exact absolute-positioned middle band
  // =========================================================================
  const isSupport = model.kind === "support";
  const isFundraiser = model.kind === "fundraiser";
  const headlineSize = isSupport && model.headline.length > 18 ? 96 : m.headlineSize;
  const layout = STORY_BLOCKS_LAYOUT[model.kind];
  const midTop = layout.middle.y;

  return new ImageResponse(
    (
      <div
        style={{
          position: "relative",
          width: "1080px",
          height: "1920px",
          display: "flex",
          flexDirection: "column",
          backgroundColor: CREAM,
        }}
      >
        {/* A) HEADER BLOCK */}
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            height: `${layout.header.h}px`,
            width: "1080px",
            backgroundColor: accent.hex,
            color: accent.textHex,
            paddingTop: "85px",
            paddingLeft: "58px",
            paddingRight: "58px",
          }}
        >
          <GroveLogoWordmark fontSize={72} textColor={accent.textHex} />
          <span
            style={{
              marginTop: "68px",
              fontFamily: "Figtree, NotoSans",
              fontSize: `${m.kickerSize}px`,
              fontWeight: 700,
              color: MINT,
              letterSpacing: "0.12em",
            }}
          >
            {model.kindUpperLabel}
          </span>
          <div
            style={{
              display: "flex",
              textAlign: "center",
              justifyContent: "center",
              marginTop: "24px",
              fontFamily: "Fraunces, NotoSans",
              fontWeight: 600,
              fontSize: `${headlineSize}px`,
              lineHeight: 1.17,
              color: accent.textHex,
              maxHeight: isSupport ? "226px" : "270px",
              overflow: "hidden",
            }}
          >
            {model.headline}
          </div>
          {model.caption ? (
            <div
              style={{
                display: "flex",
                textAlign: "center",
                marginTop: "12px",
                fontFamily: "Figtree, NotoSans",
                fontSize: `${m.captionSize}px`,
                fontWeight: 400,
                color: accent.textHex,
                opacity: 0.9,
              }}
            >
              {model.caption}
            </div>
          ) : null}
        </div>

        {/* B) CREAM MIDDLE — Every element placed with exact absolute coordinates */}
        <div
          style={{
            position: "relative",
            display: "flex",
            height: `${layout.middle.h}px`,
            width: "1080px",
            backgroundColor: CREAM,
          }}
        >
          {/* Photo */}
          {isFundraiser ? (
            <div
              style={{
                position: "absolute",
                left: `${layout.photo.x}px`,
                top: `${layout.photo.y - midTop}px`,
                display: "flex",
                width: `${layout.photo.w}px`,
                height: `${layout.photo.h}px`,
                borderTopLeftRadius: "116px",
                borderTopRightRadius: "116px",
                borderBottomLeftRadius: "35px",
                borderBottomRightRadius: "35px",
                overflow: "hidden",
              }}
            >
              <img
                src={assets.photoDataUri}
                alt=""
                width={layout.photo.w}
                height={layout.photo.h}
                style={{
                  width: `${layout.photo.w}px`,
                  height: `${layout.photo.h}px`,
                  objectFit: "cover",
                  objectPosition: "bottom center",
                }}
              />
            </div>
          ) : isSupport ? (
            <div
              style={{
                position: "absolute",
                left: `${layout.photo.x}px`,
                top: `${layout.photo.y - midTop}px`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: `${layout.photo.w}px`,
                height: `${layout.photo.h}px`,
                borderRadius: "999px",
                border: `26px solid ${MINT}`,
                padding: "8px",
                backgroundColor: CREAM,
              }}
            >
              <img
                src={assets.photoDataUri}
                alt=""
                width={714}
                height={714}
                style={{
                  width: "714px",
                  height: "714px",
                  borderRadius: "999px",
                  objectFit: "cover",
                  objectPosition: "bottom center",
                }}
              />
            </div>
          ) : (
            <div
              style={{
                position: "absolute",
                left: `${layout.photo.x}px`,
                top: `${layout.photo.y - midTop}px`,
                display: "flex",
                width: `${layout.photo.w}px`,
                height: `${layout.photo.h}px`,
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
                height={577}
                style={{
                  width: "500px",
                  height: "577px",
                  objectFit: "cover",
                  objectPosition: "bottom center",
                  borderTopLeftRadius: "250px",
                  borderTopRightRadius: "250px",
                  borderBottomLeftRadius: "27px",
                  borderBottomRightRadius: "27px",
                }}
              />
            </div>
          )}

          {/* Fundraiser Progress + Stats */}
          {isFundraiser && layout.progressBar && layout.statsPercent ? (
            <>
              <div
                style={{
                  position: "absolute",
                  left: `${layout.progressBar.x}px`,
                  top: `${layout.progressBar.y - midTop}px`,
                  display: "flex",
                  width: `${layout.progressBar.w}px`,
                  height: `${layout.progressBar.h}px`,
                  borderRadius: "999px",
                  backgroundColor: TRACK_MINT,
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
              <div
                style={{
                  position: "absolute",
                  left: `${layout.statsPercent.x}px`,
                  top: `${layout.statsPercent.y - midTop}px`,
                  width: `${layout.statsPercent.w}px`,
                  display: "flex",
                  fontFamily: "Figtree, NotoSans",
                  fontSize: `${m.fundraiserPercentSize}px`,
                  fontWeight: 700,
                  color: FOREST,
                  lineHeight: 1.15,
                }}
              >
                {progressText}
              </div>
              {model.raisedOfGoalLabel && layout.statsAmounts ? (
                <div
                  style={{
                    position: "absolute",
                    left: `${layout.statsAmounts.x}px`,
                    top: `${layout.statsAmounts.y - midTop}px`,
                    width: `${layout.statsAmounts.w}px`,
                    display: "flex",
                    fontFamily: "Figtree, NotoSans",
                    fontSize: "41px",
                    fontWeight: 400,
                    color: FOREST,
                    lineHeight: 1.15,
                  }}
                >
                  {model.raisedOfGoalLabel}
                </div>
              ) : null}
            </>
          ) : null}

          {/* Link */}
          <div
            style={{
              position: "absolute",
              left: `${layout.link.x}px`,
              top: `${layout.link.y - midTop}px`,
              width: `${layout.link.w}px`,
              display: "flex",
              fontFamily: "Figtree, NotoSans",
              fontSize: `${m.linkSize}px`,
              fontWeight: 700,
              color: FOREST,
              lineHeight: 1.15,
            }}
          >
            {model.urlPath}
          </div>

          {/* Description (Gifts & Support) */}
          {layout.description ? (
            <div
              style={{
                position: "absolute",
                left: `${layout.description.x}px`,
                top: `${layout.description.y - midTop}px`,
                width: `${layout.description.w}px`,
                display: "flex",
                fontFamily: "Figtree, NotoSans",
                fontSize: `${m.descriptionSize}px`,
                fontWeight: 400,
                color: FOREST,
                lineHeight: 1.25,
              }}
            >
              {model.subCopy}
            </div>
          ) : null}

          {/* QR */}
          {assets.qrDataUri ? (
            <img
              src={assets.qrDataUri}
              alt=""
              width={layout.qr.w}
              height={layout.qr.h}
              style={{
                position: "absolute",
                left: `${layout.qr.x}px`,
                top: `${layout.qr.y - midTop}px`,
                width: `${layout.qr.w}px`,
                height: `${layout.qr.h}px`,
              }}
            />
          ) : null}
        </div>

        {/* C) FOOTER BLOCK */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "flex-start",
            height: `${layout.footer.h}px`,
            width: "1080px",
            backgroundColor: footerBg,
            paddingTop: `${layout.button.y - layout.footer.y}px`,
            paddingLeft: `${layout.button.x}px`,
            paddingRight: `${layout.button.x}px`,
            gap: "26px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "100%",
              height: `${layout.button.h}px`,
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
              fontWeight: 400,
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
