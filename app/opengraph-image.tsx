import { ImageResponse } from "next/og";

export const alt = "Andi Muchlas — Full-Stack & Spatial Systems Engineer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Link-preview card (LinkedIn, WhatsApp, Slack, X) in the site's art direction. */
export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "#08080a",
          backgroundImage:
            "radial-gradient(circle at 82% 30%, rgba(255,77,0,0.22), transparent 45%)",
          color: "#f2f1ec",
        }}
      >
        <div style={{ display: "flex", fontSize: 24, letterSpacing: 8, color: "#9a9ca6" }}>
          ANDI<span style={{ color: "#ff4d00" }}>{"//"}</span>MUCHLAS
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 104, fontWeight: 900, lineHeight: 0.95, letterSpacing: -3 }}>
            I BUILD SYSTEMS
          </div>
          <div style={{ display: "flex", fontSize: 104, fontWeight: 900, lineHeight: 0.95, letterSpacing: -3 }}>
            THAT SCALE<span style={{ color: "#ff4d00" }}>.</span>
          </div>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 22,
            letterSpacing: 4,
            color: "#9a9ca6",
            borderTop: "1px solid rgba(255,255,255,0.12)",
            paddingTop: 28,
          }}
        >
          <span>FULL-STACK & SPATIAL SYSTEMS ENGINEER</span>
          <span>WEB · MOBILE · BACKEND · XR</span>
        </div>
      </div>
    ),
    size
  );
}
