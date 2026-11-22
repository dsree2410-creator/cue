import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { Card } from "@/components/ds/Card.tsx";
import { Input } from "@/components/ds/Input.tsx";
import { StatusAlert } from "@/components/ds/StatusAlert.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { MAX_EMERGENCY_CONTACTS, type EmergencyContactInput } from "@/services/contracts/backend.ts";
import { emergencyContactCopy as copy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

const PHONE_PATTERN = /^\+\d{8,15}$/;

const label = { fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, color: colors.text.body } as const;

/**
 * M11 design-gap screen, extended by PS7: up to four contacts. A contact's
 * place in the list is its priority (1 is called first), so priorities can
 * never clash or skip; "Move up"/"Move down" change it. Every change is
 * saved at once, so leaving the screen never loses one.
 */
export default function EmergencyContactScreen() {
  const chrome = useAppChrome("emergencyContact");
  const speech = useSpeechController();

  const [contacts, setContacts] = useState<EmergencyContactInput[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    services.emergencyContact.listContacts().then((list) => {
      if (!cancelled) setContacts(list.map(({ name, relationship, phoneE164 }) => ({ name, relationship, phoneE164 })));
    }).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  function fail(message: string) {
    setError(message);
    speech.speak(message);
  }

  function clearForm() {
    setEditing(null);
    setName("");
    setRelationship("");
    setPhone("");
  }

  async function persist(next: EmergencyContactInput[], spoken: string): Promise<boolean> {
    setError("");
    setSaving(true);
    try {
      await services.emergencyContact.saveContacts(next);
      setContacts(next);
      speech.speak(spoken);
      return true;
    } catch {
      fail(copy.saveFailed);
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function submit() {
    if (!name.trim()) return fail(copy.errors.nameRequired);
    if (!relationship.trim()) return fail(copy.errors.relationshipRequired);
    if (!PHONE_PATTERN.test(phone.trim())) return fail(copy.errors.phoneInvalid);
    const entry = { name: name.trim(), relationship: relationship.trim(), phoneE164: phone.trim() };

    if (editing !== null) {
      const next = contacts.map((c, i) => (i === editing ? entry : c));
      if (await persist(next, copy.updated(entry.name))) clearForm();
      return;
    }
    if (contacts.length >= MAX_EMERGENCY_CONTACTS) return fail(copy.full(MAX_EMERGENCY_CONTACTS));
    const next = [...contacts, entry];
    if (await persist(next, copy.added(entry.name, next.length))) clearForm();
  }

  function startEdit(i: number) {
    const c = contacts[i]!;
    setEditing(i);
    setName(c.name);
    setRelationship(c.relationship);
    setPhone(c.phoneE164);
    setError("");
  }

  function move(i: number, by: -1 | 1) {
    const j = i + by;
    if (j < 0 || j >= contacts.length) return;
    const next = [...contacts];
    [next[i], next[j]] = [next[j]!, next[i]!];
    // Editing a row that just moved would save over the wrong one.
    clearForm();
    void persist(next, copy.moved(contacts[i]!.name, j + 1));
  }

  function remove(i: number) {
    const gone = contacts[i]!;
    clearForm();
    void persist(
      contacts.filter((_, k) => k !== i),
      copy.removed(gone.name),
    );
  }

  const full = contacts.length >= MAX_EMERGENCY_CONTACTS;
  const showForm = editing !== null || !full;

  return (
    <AppShell {...chrome}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>{copy.title}</Text>
      <Text style={{ ...label, lineHeight: typography.fontSize.body * 1.55 }}>{copy.intro}</Text>

      {contacts.length === 0 ? <Text style={label}>{copy.none}</Text> : null}

      {contacts.map((c, i) => (
        <Card key={`${i}-${c.phoneE164}`} padding="md" testID={`emergency-contact-${i + 1}`}>
          <View accessible accessibilityLabel={copy.rowLabel(i + 1, c.name, c.relationship, c.phoneE164)} style={{ gap: 2 }}>
            <Text
              style={{
                fontFamily: typography.fontFamily.body,
                fontWeight: typography.fontWeight.bold,
                fontSize: typography.fontSize.xs,
                letterSpacing: 1.5,
                textTransform: "uppercase",
                color: colors.tealRamp[800],
              }}
            >
              {copy.priority(i + 1)}
            </Text>
            <Text style={{ ...label, fontWeight: typography.fontWeight.semibold, color: colors.text.heading }}>{`${c.name} · ${c.relationship}`}</Text>
            <Text style={{ ...label, color: colors.text.muted }}>{c.phoneE164}</Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
            {i > 0 ? (
              <Button tone="outline" size="sm" icon="arrow-up" onPress={() => move(i, -1)} disabled={saving} accessibilityLabel={copy.moveUpLabel(c.name)}>
                {copy.moveUp}
              </Button>
            ) : null}
            {i < contacts.length - 1 ? (
              <Button tone="outline" size="sm" icon="arrow-down" onPress={() => move(i, 1)} disabled={saving} accessibilityLabel={copy.moveDownLabel(c.name)}>
                {copy.moveDown}
              </Button>
            ) : null}
            <Button tone="outline" size="sm" icon="pencil" onPress={() => startEdit(i)} disabled={saving} accessibilityLabel={copy.editLabel(c.name)}>
              {copy.edit}
            </Button>
            <Button tone="outline" size="sm" icon="trash-2" onPress={() => remove(i)} disabled={saving} accessibilityLabel={copy.removeLabel(c.name)}>
              {copy.remove}
            </Button>
          </View>
        </Card>
      ))}

      {full && editing === null ? <Text style={label}>{copy.full(MAX_EMERGENCY_CONTACTS)}</Text> : null}

      {showForm ? (
        <View style={{ gap: 12 }}>
          <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 20, color: colors.text.heading }} accessibilityRole="header">
            {editing !== null ? copy.editHeading(contacts[editing]!.name) : copy.addHeading}
          </Text>
          <Input label={copy.nameLabel} icon="user" placeholder="Priya" value={name} onChangeText={setName} />
          <Input label={copy.relationshipLabel} icon="users" placeholder="Sister" value={relationship} onChangeText={setRelationship} />
          <Input label={copy.phoneLabel} icon="phone" placeholder="+919812345678" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />

          {error ? <StatusAlert tone="danger" title="Contact Not Saved" detail={error} chevron={false} /> : null}

          <Button tone="primary" size="lg" fullWidth icon={editing !== null ? "check" : "plus"} onPress={submit} disabled={saving}>
            {editing !== null ? copy.update : copy.add}
          </Button>
          {editing !== null ? (
            <Button tone="ghost" size="md" fullWidth onPress={clearForm} disabled={saving}>
              {copy.cancelEdit}
            </Button>
          ) : null}
        </View>
      ) : error ? (
        <StatusAlert tone="danger" title="Contact Not Saved" detail={error} chevron={false} />
      ) : null}
    </AppShell>
  );
}
