import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#064E3B",
          borderRadius: 36,
        }}
      >
        <svg
          width="160"
          height="160"
          viewBox="0 0 16 16"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect x="0" y="0" width="16" height="16" rx="3" fill="#064E3B" />
          <rect x="1" y="1" width="14" height="14" rx="2" fill="#059669" />
          <rect x="1" y="1" width="14" height="2" fill="#10B981" />
          <rect x="7" y="4" width="2" height="4" fill="#FDE047" />
          <rect x="5" y="3" width="2" height="2" fill="#BEF264" />
          <rect x="9" y="2" width="2" height="2" fill="#FACC15" />
          <rect x="10" y="3" width="1" height="1" fill="#FEF08A" />
          <rect x="4" y="4" width="1" height="1" fill="#86EFAC" />
          <rect x="2" y="8" width="5" height="4" fill="#FFFBEB" />
          <rect x="9" y="8" width="5" height="4" fill="#FEF3C7" />
          <rect x="7" y="9" width="2" height="4" fill="#D97706" />
          <rect x="3" y="9" width="3" height="1" fill="#94A3B8" />
          <rect x="3" y="11" width="2" height="1" fill="#CBD5E1" />
          <rect x="10" y="9" width="3" height="1" fill="#94A3B8" />
          <rect x="10" y="11" width="2" height="1" fill="#CBD5E1" />
          <rect x="2" y="12" width="12" height="2" fill="#0F172A" />
          <rect x="3" y="12" width="4" height="1" fill="#F59E0B" />
          <rect x="9" y="12" width="4" height="1" fill="#F59E0B" />
        </svg>
      </div>
    ),
    {
      ...size,
    }
  );
}
