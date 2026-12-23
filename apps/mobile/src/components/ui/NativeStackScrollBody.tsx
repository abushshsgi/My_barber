import type { ReactElement, Ref } from "react";
import {
  ScrollView,
  type ScrollViewProps,
  StyleSheet,
} from "react-native";

/** Flex child scroll — stack ichida viewport chegaralangan bo‘lishi uchun (web + native). */
export const nativeStackScrollBodyStyle = StyleSheet.create({
  body: {
    flex: 1,
    minHeight: 0,
  },
}).body;

type Props = ScrollViewProps & {
  scrollRef?: Ref<ScrollView>;
};

export function NativeStackScrollBody({
  style,
  scrollRef,
  keyboardShouldPersistTaps = "handled",
  showsVerticalScrollIndicator = false,
  ...rest
}: Props): ReactElement {
  return (
    <ScrollView
      ref={scrollRef}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      showsVerticalScrollIndicator={showsVerticalScrollIndicator}
      style={[nativeStackScrollBodyStyle, style]}
      {...rest}
    />
  );
}