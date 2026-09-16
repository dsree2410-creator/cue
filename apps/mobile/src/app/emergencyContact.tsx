import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { Input } from "@/components/ds/Input.tsx";
import { StatusAlert } from "@/components/ds/StatusAlert.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { emergencyContactCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

const PHONE_PATTERN = /^\+\d{8,15}$/;

/** M11 design-gap screen — no counterpart in the design bundle. */
export default function EmergencyContactScreen() {
  const chrome = useAppChrome("emergencyContact");
  const speech = useSpeechController();

  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    services.emergencyContact.getContact().then((contact) => {
      if (cancelled || !contact) return;
      setName(contact.name);
      setRelationship(contact.relationship);
      setPhone(contact.phoneE164);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function fail(message: string) {
    setError(message);
    speech.speak(message);
  }

  async function save() {
    if (!name.trim()) return fail(emergencyContactCopy.errors.nameRequired);
    if (!relationship.trim()) return fail(emergencyContactCopy.errors.relationshipRequired);
    if (!PHONE_PATTERN.test(phone.trim())) return fail(emergencyContactCopy.errors.phoneInvalid);

    setError("");
    setSaving(true);
    try {
      await services.emergencyContact.setContact({ name: name.trim(), relationship: relationship.trim(), phoneE164: phone.trim() });
      speech.speak(emergencyContactCopy.saved(name.trim()));
      router.replace("/settings");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell {...chrome}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>Emergency contact</Text>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body }}>
        {emergencyContactCopy.intro}
      </Text>

      <Input label={emergencyContactCopy.nameLabel} icon="user" placeholder="Priya" value={name} onChangeText={setName} />
      <Input label={emergencyContactCopy.relationshipLabel} icon="users" placeholder="Sister" value={relationship} onChangeText={setRelationship} />
      <Input label={emergencyContactCopy.phoneLabel} icon="phone" placeholder="+919812345678" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />

      {error ? <StatusAlert tone="danger" title="Contact Not Saved" detail={error} chevron={false} /> : null}

      <View style={{ marginTop: "auto" }}>
        <Button tone="primary" size="lg" fullWidth onPress={save} disabled={saving}>
          {emergencyContactCopy.save}
        </Button>
      </View>
    </AppShell>
  );
}
