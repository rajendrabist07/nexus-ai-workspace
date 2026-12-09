import { ImageResponse } from "next/og";

export const runtime = "edge";

export const size = {
  width: 32,
  height: 32,
};
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0B0C0E",
          borderRadius: "6px",
        }}
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect
            x="10"
            y="16"
            width="16"
            height="32"
            rx="3"
            stroke="#F2F3F5"
            strokeWidth="5"
          />
          <rect
            x="38"
            y="16"
            width="16"
            height="32"
            rx="3"
            stroke="#F2F3F5"
            strokeWidth="5"
          />
          <line
            x1="26"
            y1="32"
            x2="38"
            y2="32"
            stroke="#F59E0B"
            strokeWidth="5"
            strokeLinecap="square"
          />
          <rect x="29" y="27" width="6" height="10" rx="1" fill="#F59E0B" />
        </svg>
      </div>
    ),
    { ...size },
  );
}
