// Development-only component gallery (Section 6: "excluded from release
// builds"). Guarded in _layout.tsx, which only registers the `dev/` route
// group when `__DEV__` is true — see src/app/_layout.tsx.
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Badge, Button, Card, Checkbox, IconButton, Input, ListRow, StatusAlert, Switch, TabBar, VoiceStatus } from "@/components/ds/index.ts";
import { colors } from "@/theme/colors.ts";
import { typography } from "@/theme/typography.ts";
import { space } from "@/theme/spacing.ts";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space[4] }}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: typography.fontSize.h3, color: colors.text.heading }}>{title}</Text>
      {children}
    </View>
  );
}

export default function ComponentGallery() {
  // Metro replaces `__DEV__` with a literal `false` in release bundles, so
  // this branch (and everything it imports) is dead code there — the
  // minifier strips it. This is what "excluded from release builds" means
  // in practice for an Expo Router file-based route (Section 6).
  if (!__DEV__) return null;
  return <ComponentGalleryContent />;
}

function ComponentGalleryContent() {
  const [checked, setChecked] = useState(false);
  const [on, setOn] = useState(true);
  const [tab, setTab] = useState("home");
  const [text, setText] = useState("");

  return (
    <ScrollView contentContainerStyle={{ padding: space[5], gap: space[8] }} style={{ backgroundColor: colors.surface.page }}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: typography.fontSize.h1, color: colors.text.heading }}>
        Design system gallery
      </Text>

      <Section title="Button — tones">
        <View style={{ gap: space[3] }}>
          <Button tone="primary" onPress={() => {}}>Primary</Button>
          <Button tone="secondary" onPress={() => {}}>Secondary</Button>
          <Button tone="accent" onPress={() => {}}>Accent</Button>
          <Button tone="danger" onPress={() => {}}>Danger</Button>
          <Button tone="outline" onPress={() => {}}>Outline</Button>
          <Button tone="ghost" onPress={() => {}}>Ghost</Button>
          <Button tone="primary" onPress={() => {}} disabled>Disabled</Button>
        </View>
      </Section>

      <Section title="Button — sizes">
        <View style={{ gap: space[3] }}>
          <Button size="sm" onPress={() => {}}>Small (44)</Button>
          <Button size="md" onPress={() => {}}>Medium (52)</Button>
          <Button size="lg" onPress={() => {}}>Large (60)</Button>
          <Button size="lg" icon="mail" iconAfter="chevron-right" onPress={() => {}}>With icons</Button>
        </View>
      </Section>

      <Section title="IconButton — tones">
        <View style={{ flexDirection: "row", gap: space[3] }}>
          <IconButton icon="arrow-left" accessibilityLabel="Back" tone="plain" onPress={() => {}} />
          <IconButton icon="arrow-left" accessibilityLabel="Back" tone="soft" onPress={() => {}} />
          <IconButton icon="arrow-left" accessibilityLabel="Back" tone="solid" onPress={() => {}} />
          <IconButton icon="arrow-left" accessibilityLabel="Back" tone="teal" onPress={() => {}} />
          <View style={{ backgroundColor: colors.brand.navy, padding: space[2] }}>
            <IconButton icon="arrow-left" accessibilityLabel="Back" tone="inverse" onPress={() => {}} />
          </View>
        </View>
      </Section>

      <Section title="Card">
        <Card tone="default">
          <Text>Default card</Text>
        </Card>
        <Card tone="brand">
          <Text style={{ color: "#fff" }}>Brand card</Text>
        </Card>
        <Card tone="accent">
          <Text>Accent card</Text>
        </Card>
      </Section>

      <Section title="Badge">
        <View style={{ flexDirection: "row", gap: space[3], flexWrap: "wrap" }}>
          <Badge tone="safe">Granted</Badge>
          <Badge tone="warning">Needed</Badge>
          <Badge tone="danger">Off</Badge>
          <Badge tone="navy">On</Badge>
          <Badge tone="teal">Live</Badge>
          <Badge tone="neutral">Paused</Badge>
        </View>
      </Section>

      <Section title="Input">
        <Input label="Email" icon="mail" placeholder="you@example.com" value={text} onChangeText={setText} hint="Cue reads every field aloud." />
        <Input label="Password" icon="lock" value="" onChangeText={() => {}} error="Your password is at least 8 characters." />
      </Section>

      <Section title="Switch and Checkbox">
        <Switch checked={on} onChange={setOn} label="Spatial tone before speech" description="A short tone panned left or right, then the sentence." />
        <Checkbox checked={checked} onChange={setChecked} label="I accept the terms and privacy notice" />
      </Section>

      <Section title="StatusAlert — tones">
        <StatusAlert tone="danger" title="Check Your Details" detail="Enter an email address you can open." chevron={false} />
        <StatusAlert tone="warning" title="Low Confidence" detail="Check again — the note may be folded." chevron={false} />
        <StatusAlert tone="safe" title="Aim Looks Right" detail="Text is centred. The glasses are sitting straight." chevron={false} />
        <StatusAlert tone="info" title="Code Sent" detail="The message arrives in under a minute." chevron={false} />
      </Section>

      <Section title="VoiceStatus — states">
        <VoiceStatus state="listening" />
        <VoiceStatus state="speaking" title="Guiding to Office" detail="MG Road, 8 minutes on foot." />
        <VoiceStatus state="muted" title="Guiding stopped" detail="Glasses disconnected. Use your cane." />
        <VoiceStatus state="arrived" detail="Entrance is on your right." />
      </Section>

      <Section title="ListRow">
        <View style={{ borderWidth: 1, borderColor: colors.border.subtle, borderRadius: 16, overflow: "hidden" }}>
          <ListRow icon="house" tone="teal" title="Home" detail="Jayanagar 4th Block · 14 min walk" onPress={() => {}} />
          <ListRow icon="headphones" tone="teal" title="Earphones" detail="Connected" chevron={false} />
          <ListRow icon="phone" tone="amber" title="Emergency contact" detail="Priya · sister" onPress={() => {}} />
        </View>
      </Section>

      <Section title="TabBar">
        <TabBar
          value={tab}
          onChange={setTab}
          items={[
            { id: "home", label: "Home", icon: "house" },
            { id: "places", label: "Places", icon: "map-pin" },
            { id: "log", label: "Log", icon: "list" },
            { id: "settings", label: "Settings", icon: "settings" },
          ]}
        />
      </Section>
    </ScrollView>
  );
}
