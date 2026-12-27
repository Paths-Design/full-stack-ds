import React, { useState } from "react";
import { Button, Pressable, ScrollView, Text, TextInput, View, requireNativeComponent, type ViewProps } from "react-native";
import { Icon } from "@fsds/react-native";
import { Stack } from "@fsds/react-native/primitives";
import { FsdsThemeProvider } from "@fsds/react-native/tokens";

// Exercise the installed native managers independently of the generated JS.
const Group = requireNativeComponent<ViewProps>("FsdsDisclosureGroup");
const Heading = requireNativeComponent<ViewProps>("FsdsDisclosureHeading");

export default function DisclosureApp() {
  const [events, setEvents] = useState<string[]>([]);
  const [reverse, setReverse] = useState(false);
  function heading(id: string, disabled = false) {
    return <Heading key={id}>
      <Pressable accessibilityRole="button" testID={id} accessibilityLabel={id}
        disabled={disabled} accessibilityState={{ disabled }} focusable={!disabled}
        onPress={() => setEvents(old => [...old, id])}>
        <Text style={{ padding: 8 }}>{id}</Text>
      </Pressable>
    </Heading>;
  }
  return <FsdsThemeProvider value={{ tokens: {} }}>
    <ScrollView contentContainerStyle={{ padding: 32 }}>
      <Stack variant="vertical" layout="stack">
        <Text>Events={events.join("|")}</Text>
        <Text>Order={reverse ? "reverse" : "forward"}</Text>
        <Button title="Reverse" onPress={() => setReverse(old => !old)} />
        <Group>
          <View>{(reverse ? ["c", "skip", "b", "a"] : ["a", "b", "skip", "c"]).map(id => heading(id, id === "skip"))}</View>
          <Group>{heading("inner-one")}{heading("inner-two")}</Group>
          <TextInput testID="editor" defaultValue="abcd" />
        </Group>
        <Button title="Outside" onPress={() => setEvents(old => [...old, "outside"])} />
        <Icon name="check" size="sm" />
        <Text>Source: __FSDS_SOURCE_REVISION__</Text>
        <Text>Native package: __FSDS_NATIVE_PAYLOAD_SHA256__</Text>
        <Text>Icon package: __FSDS_ICON_PAYLOAD_SHA256__</Text>
      </Stack>
    </ScrollView>
  </FsdsThemeProvider>;
}
