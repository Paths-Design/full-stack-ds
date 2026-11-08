import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { Button, Icon } from "@full-stack-ds/react-native";
import { Stack } from "@full-stack-ds/react-native/primitives";
import { FsdsThemeProvider } from "@full-stack-ds/react-native/tokens";

const theme = { tokens: { "semantic.color.action.background.primary.default": "#123456" } };

export default function App() {
  const [count, setCount] = useState(0);
  const [disabled, setDisabled] = useState(false);
  const [selected, setSelected] = useState<boolean | undefined>(undefined);
  const selection = selected === undefined ? "omitted" : selected ? "on" : "off";
  return (
    <FsdsThemeProvider value={theme}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Stack variant="vertical" layout="stack" style={styles.stack} testID="packed-stack">
          <Text style={styles.heading}>Packed native consumer</Text>
          <Text style={styles.body}>日本語: こんにちは</Text>
          <Text style={styles.body}>العربية: مرحباً</Text>
          <Icon name="alarm" size="lg" decorative={false} ariaLabel="Packed alarm icon" />
          <Text style={styles.count} testID="native-count" accessibilityLiveRegion="polite">Count: {count}</Text>
          <Button variant="primary" size="large" disabled={disabled} ariaLabel="Increment count"
            testID="increment-count" onClick={() => setCount(value => value + 1)}>Increment count</Button>
          <Pressable accessibilityRole="button" accessibilityLabel={disabled ? "Enable action" : "Disable action"}
            testID="toggle-disabled" style={styles.control} onPress={() => setDisabled(value => !value)}>
            <Text style={styles.controlText}>{disabled ? "Enable action" : "Disable action"}</Text>
          </Pressable>
          <Text style={styles.body}>Action: {disabled ? "disabled" : "enabled"}</Text>
          <Button variant="secondary" size="large" ariaLabel="Toggle selection" ariaPressed={selected}
            testID="toggle-selection" onClick={() => setSelected(value => value === undefined ? false : value === false ? true : undefined)}>
            Selection: {selection}
          </Button>
          <Text style={styles.note}>Primary action theme: #123456</Text>
          <Text selectable style={styles.identity}>Source: __FSDS_SOURCE_REVISION__</Text>
          <Text selectable style={styles.identity}>Native package: __FSDS_NATIVE_PAYLOAD_SHA256__</Text>
          <Text selectable style={styles.identity}>Icon package: __FSDS_ICON_PAYLOAD_SHA256__</Text>
        </Stack>
      </ScrollView>
    </FsdsThemeProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#ffffff" },
  content: { paddingHorizontal: 20, paddingTop: 48, paddingBottom: 40 },
  stack: { gap: 18 },
  heading: { color: "#102030", fontSize: 25, fontWeight: "700" },
  body: { color: "#102030", fontSize: 18 },
  count: { color: "#102030", fontSize: 24, fontWeight: "600" },
  control: { minHeight: 48, padding: 12, borderWidth: 1, borderColor: "#123456", borderRadius: 8 },
  controlText: { color: "#123456", fontSize: 18, textAlign: "center" },
  note: { color: "#334455", fontSize: 15 },
  identity: { color: "#334455", fontSize: 12 },
});
