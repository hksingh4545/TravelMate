import Svg, { Path } from "react-native-svg";

export function SavedBookmarkIcon({
  saved,
  color,
  size = 18,
}: {
  saved: boolean;
  color: string;
  size?: number;
}) {
  return (
    <Svg
      accessibilityElementsHidden
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      <Path
        d="M6.5 3.5A2.5 2.5 0 0 1 9 1h6a2.5 2.5 0 0 1 2.5 2.5V21l-5.5-3.8L6.5 21V3.5Z"
        fill={saved ? color : "none"}
        stroke={color}
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </Svg>
  );
}
