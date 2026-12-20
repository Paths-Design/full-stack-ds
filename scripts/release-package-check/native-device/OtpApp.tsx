import React, { useState } from "react";
import { Button, ScrollView, Text } from "react-native";
import { Icon, OTP } from "@fsds/react-native";
import { Stack } from "@fsds/react-native/primitives";
import { FsdsThemeProvider } from "@fsds/react-native/tokens";

const scenarios = ["accept", "refuse", "uncontrolled", "disabled", "readOnly", "alphanumeric", "delayed", "delayedFirst"] as const;
type Scenario = typeof scenarios[number];

function Entry({ scenario }: { scenario: Scenario }) {
  const [value, setValue] = useState(scenario === "refuse" || scenario === "delayed" ? "12345" : "");
  const delayed = scenario === "delayed" || scenario === "delayedFirst";
  const [pending, setPending] = useState<string>();
  const [events, setEvents] = useState<string[]>([]);
  function record(kind: string, next: string) {
    setEvents(previous => [...previous, kind + "=" + JSON.stringify(next)]);
  }
  return (
    <>
      <Text testID="scenario">{scenario}</Text>
      <Text testID="parent-value">Parent={JSON.stringify(value)}</Text>
      <Text testID="event-log">Events={events.join("|")}</Text>
      <OTP label="Verification code" fieldLabel="Code character"
        mode={scenario === "alphanumeric" ? "alphanumeric" : "numeric"}
        disabled={scenario === "disabled"} readOnly={scenario === "readOnly"}
        value={scenario === "uncontrolled" ? undefined : value}
        onChange={next => {
          record("change", next);
          if (delayed) setPending(next);
          else if (scenario !== "refuse" && scenario !== "uncontrolled") setValue(next);
        }}
        onComplete={next => record("complete", next)} />
      {delayed && (
        <Button title="Accept edit" disabled={pending === undefined} onPress={() => {
          if (pending === undefined) return;
          record("accept", pending);
          setValue(pending);
          setPending(undefined);
        }} />
      )}
    </>
  );
}

// Synthetic input only. The visible transcript lets the device test compare
// callbacks with the native text fields and the parent independently.
export default function OtpApp() {
  const [step, setStep] = useState(0);
  return (
    <FsdsThemeProvider value={{ tokens: {} }}>
      <ScrollView keyboardShouldPersistTaps="always" contentContainerStyle={{ padding: 32 }}>
        <Stack variant="vertical" layout="stack">
          <Button title="Next scenario" onPress={() => setStep(current => current + 1)} />
          <Entry key={step} scenario={scenarios[step % scenarios.length]!} />
          <Icon name="check" size="lg" decorative={false} ariaLabel="Check icon" />
          <Text>Source: __FSDS_SOURCE_REVISION__</Text>
          <Text>Native package: __FSDS_NATIVE_PAYLOAD_SHA256__</Text>
          <Text>Icon package: __FSDS_ICON_PAYLOAD_SHA256__</Text>
        </Stack>
      </ScrollView>
    </FsdsThemeProvider>
  );
}
