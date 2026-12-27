import Svg, {
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

export function BrandIcon({ size = 44 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 512 512">
      <Defs>
        <LinearGradient id="brandBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#fb3748" />
          <Stop offset="100%" stopColor="#c81d25" />
        </LinearGradient>
        <LinearGradient id="brandGloss" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#ffffff" stopOpacity="0.18" />
          <Stop offset="50%" stopColor="#ffffff" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Rect
        x="24"
        y="24"
        width="464"
        height="464"
        rx="108"
        fill="url(#brandBg)"
      />
      <Rect
        x="24"
        y="24"
        width="464"
        height="464"
        rx="108"
        fill="url(#brandGloss)"
      />
      <G
        fill="none"
        stroke="#fafafa"
        strokeWidth={34}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Path d="M256 128v180" />
        <Path d="M174 234l82 82 82-82" />
        <Path d="M132 328v32a28 28 0 0 0 28 28h192a28 28 0 0 0 28-28v-32" />
      </G>
    </Svg>
  );
}
