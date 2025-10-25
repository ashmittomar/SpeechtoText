import { useEffect, useState } from "react";
import { Platform } from "react-native";


export default function useWebFocus() {
  const [isFocused, setIsFocused] = useState(true);

  useEffect(() => {
    if (Platform.OS === "web") {
      // Handle focus detection for Web
      const handleFocus = () => setIsFocused(true);
      const handleBlur = () => setIsFocused(false);

      window.addEventListener("focus", handleFocus);
      window.addEventListener("blur", handleBlur);

      return () => {
        window.removeEventListener("focus", handleFocus);
        window.removeEventListener("blur", handleBlur);
      };
    } else {
      // Native platforms always considered "focused"
      setIsFocused(true);
    }
  }, []);

  return isFocused;
}
