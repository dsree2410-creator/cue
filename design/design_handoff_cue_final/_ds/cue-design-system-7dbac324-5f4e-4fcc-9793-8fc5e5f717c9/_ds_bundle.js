/* @ds-bundle: {"format":4,"namespace":"CueDesignSystem_7dbac3","components":[{"name":"Badge","sourcePath":"components/core/Badge.jsx"},{"name":"Button","sourcePath":"components/core/Button.jsx"},{"name":"Card","sourcePath":"components/core/Card.jsx"},{"name":"Icon","sourcePath":"components/core/Icon.jsx"},{"name":"IconButton","sourcePath":"components/core/IconButton.jsx"},{"name":"StatusAlert","sourcePath":"components/feedback/StatusAlert.jsx"},{"name":"VoiceStatus","sourcePath":"components/feedback/VoiceStatus.jsx"},{"name":"Checkbox","sourcePath":"components/forms/Checkbox.jsx"},{"name":"Input","sourcePath":"components/forms/Input.jsx"},{"name":"Switch","sourcePath":"components/forms/Switch.jsx"},{"name":"AppBar","sourcePath":"components/navigation/AppBar.jsx"},{"name":"ListRow","sourcePath":"components/navigation/ListRow.jsx"},{"name":"TabBar","sourcePath":"components/navigation/TabBar.jsx"}],"sourceHashes":{"components/core/Badge.jsx":"d568e9654583","components/core/Button.jsx":"5badd55a70dc","components/core/Card.jsx":"774a8fbbbd09","components/core/Icon.jsx":"0408b5b20955","components/core/IconButton.jsx":"bd2e988e31ef","components/feedback/StatusAlert.jsx":"4f1772f99fe2","components/feedback/VoiceStatus.jsx":"736dd3145f52","components/forms/Checkbox.jsx":"098dd52997bf","components/forms/Input.jsx":"dfd84c09c425","components/forms/Switch.jsx":"bea3c83dac7a","components/navigation/AppBar.jsx":"55ab2c5d9ee7","components/navigation/ListRow.jsx":"6a9e0637c7ab","components/navigation/TabBar.jsx":"553daf62691d","ui_kits/cue-app/AppShell.jsx":"af74591580a6","ui_kits/cue-app/HomeScreen.jsx":"b892220acb9f","ui_kits/cue-app/OnboardingScreen.jsx":"d22248773a48","ui_kits/cue-app/PlacesScreen.jsx":"57478e9ff549","ui_kits/cue-app/SettingsScreen.jsx":"443ae1676fb2"},"inlinedExternals":[],"unexposedExports":[]} */

(() => {

const __ds_ns = (window.CueDesignSystem_7dbac3 = window.CueDesignSystem_7dbac3 || {});

const __ds_scope = {};

(__ds_ns.__errors = __ds_ns.__errors || []);

// components/core/Card.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const TONES = {
  default: {
    bg: 'var(--surface-card)',
    bd: 'var(--border-subtle)',
    fg: 'var(--text-body)'
  },
  sunken: {
    bg: 'var(--surface-sunken)',
    bd: 'transparent',
    fg: 'var(--text-body)'
  },
  brand: {
    bg: 'var(--surface-brand)',
    bd: 'transparent',
    fg: 'var(--text-on-inverse)'
  },
  teal: {
    bg: 'var(--cue-teal)',
    bd: 'transparent',
    fg: '#fff'
  },
  accent: {
    bg: 'var(--surface-accent-soft)',
    bd: 'var(--amber-100)',
    fg: 'var(--text-body)'
  }
};
function Card({
  children,
  tone = 'default',
  elevation = 'sm',
  padding = 'md',
  interactive,
  style,
  ...rest
}) {
  const t = TONES[tone] || TONES.default;
  const [h, setH] = React.useState(false);
  const pad = padding === 'none' ? 0 : padding === 'lg' ? 'var(--pad-card-lg)' : padding === 'sm' ? 'var(--space-4)' : 'var(--pad-card)';
  const sh = elevation === 'none' ? 'none' : elevation === 'md' ? 'var(--shadow-md)' : elevation === 'lg' ? 'var(--shadow-lg)' : 'var(--shadow-sm)';
  return /*#__PURE__*/React.createElement("div", _extends({
    onMouseEnter: () => setH(true),
    onMouseLeave: () => setH(false),
    style: {
      background: t.bg,
      color: t.fg,
      border: `1px solid ${t.bd}`,
      borderRadius: 'var(--radius-card)',
      padding: pad,
      boxShadow: interactive && h ? 'var(--shadow-md)' : sh,
      transform: interactive && h ? 'translateY(-1px)' : 'none',
      cursor: interactive ? 'pointer' : undefined,
      transition: 'box-shadow var(--dur-base) var(--ease-standard),transform var(--dur-base) var(--ease-standard)',
      ...style
    }
  }, rest), children);
}
Object.assign(__ds_scope, { Card });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Card.jsx", error: String((e && e.message) || e) }); }

// components/core/Icon.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CDN = 'https://unpkg.com/lucide-static@0.428.0/icons/';
function Icon({
  name,
  size = 24,
  stroke = 2,
  color = 'currentColor',
  label,
  style,
  ...rest
}) {
  const url = `url("${CDN}${name}.svg")`;
  return /*#__PURE__*/React.createElement("span", _extends({
    role: label ? 'img' : 'presentation',
    "aria-label": label,
    "aria-hidden": label ? undefined : true,
    style: {
      display: 'inline-block',
      width: size,
      height: size,
      flex: '0 0 auto',
      backgroundColor: color,
      WebkitMaskImage: url,
      maskImage: url,
      WebkitMaskRepeat: 'no-repeat',
      maskRepeat: 'no-repeat',
      WebkitMaskPosition: 'center',
      maskPosition: 'center',
      WebkitMaskSize: 'contain',
      maskSize: 'contain',
      ...style
    }
  }, rest));
}
Object.assign(__ds_scope, { Icon });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Icon.jsx", error: String((e && e.message) || e) }); }

// components/core/Badge.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const TONES = {
  warning: {
    bg: 'var(--cue-amber)',
    fg: 'var(--cue-navy)'
  },
  danger: {
    bg: 'var(--danger-500)',
    fg: '#fff'
  },
  safe: {
    bg: 'var(--safe-500)',
    fg: '#fff'
  },
  navy: {
    bg: 'var(--cue-navy)',
    fg: '#fff'
  },
  teal: {
    bg: 'var(--cue-teal)',
    fg: '#fff'
  },
  neutral: {
    bg: 'var(--neutral-100)',
    fg: 'var(--neutral-700)'
  }
};
function Badge({
  children,
  tone = 'neutral',
  icon,
  size = 'md',
  style,
  ...rest
}) {
  const t = TONES[tone] || TONES.neutral;
  return /*#__PURE__*/React.createElement("span", _extends({
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 'var(--space-2)',
      background: t.bg,
      color: t.fg,
      borderRadius: 'var(--radius-pill)',
      padding: size === 'sm' ? '4px 10px' : '7px 16px',
      font: 'var(--type-label)',
      fontSize: size === 'sm' ? 'var(--fs-xs)' : 'var(--fs-sm)',
      ...style
    }
  }, rest), icon && /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon,
    size: size === 'sm' ? 14 : 16
  }), children);
}
Object.assign(__ds_scope, { Badge });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Badge.jsx", error: String((e && e.message) || e) }); }

// components/core/Button.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const TONES = {
  primary: {
    bg: 'var(--action-primary-bg)',
    fg: 'var(--action-primary-fg)',
    bd: 'transparent',
    hover: 'var(--action-primary-bg-hover)',
    active: 'var(--action-primary-bg-active)'
  },
  secondary: {
    bg: 'var(--action-secondary-bg)',
    fg: 'var(--action-secondary-fg)',
    bd: 'transparent',
    hover: 'var(--action-secondary-bg-hover)',
    active: 'var(--action-secondary-bg-active)'
  },
  accent: {
    bg: 'var(--action-accent-bg)',
    fg: 'var(--action-accent-fg)',
    bd: 'transparent',
    hover: 'var(--action-accent-bg-hover)',
    active: 'var(--amber-700)'
  },
  danger: {
    bg: 'var(--danger-500)',
    fg: '#fff',
    bd: 'transparent',
    hover: 'var(--danger-700)',
    active: 'var(--danger-700)'
  },
  outline: {
    bg: 'transparent',
    fg: 'var(--action-ghost-fg)',
    bd: 'var(--border-brand)',
    hover: 'var(--action-ghost-bg-hover)',
    active: 'var(--navy-100)'
  },
  ghost: {
    bg: 'transparent',
    fg: 'var(--action-ghost-fg)',
    bd: 'transparent',
    hover: 'var(--action-ghost-bg-hover)',
    active: 'var(--navy-100)'
  }
};
const SIZES = {
  sm: {
    h: 44,
    px: 18,
    fs: 'var(--fs-sm)',
    icon: 18
  },
  md: {
    h: 52,
    px: 24,
    fs: 'var(--fs-body)',
    icon: 20
  },
  lg: {
    h: 60,
    px: 32,
    fs: 'var(--fs-lg)',
    icon: 24
  }
};
function Button({
  children,
  tone = 'primary',
  size = 'md',
  icon,
  iconAfter,
  fullWidth,
  disabled,
  style,
  ...rest
}) {
  const t = TONES[tone] || TONES.primary;
  const s = SIZES[size] || SIZES.md;
  const [h, setH] = React.useState(false);
  const [a, setA] = React.useState(false);
  return /*#__PURE__*/React.createElement("button", _extends({
    type: "button",
    disabled: disabled,
    onMouseEnter: () => setH(true),
    onMouseLeave: () => {
      setH(false);
      setA(false);
    },
    onMouseDown: () => setA(true),
    onMouseUp: () => setA(false),
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 'var(--space-3)',
      minHeight: s.h,
      padding: `0 ${s.px}px`,
      width: fullWidth ? '100%' : undefined,
      font: 'var(--type-body-strong)',
      fontSize: s.fs,
      letterSpacing: '0.01em',
      color: disabled ? 'var(--action-disabled-fg)' : t.fg,
      background: disabled ? 'var(--action-disabled-bg)' : a ? t.active : h ? t.hover : t.bg,
      border: `2px solid ${disabled ? 'transparent' : t.bd}`,
      borderRadius: 'var(--radius-control)',
      cursor: disabled ? 'not-allowed' : 'pointer',
      transform: a && !disabled ? 'scale(.985)' : 'none',
      transition: 'var(--transition-control)',
      ...style
    }
  }, rest), icon && /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon,
    size: s.icon
  }), /*#__PURE__*/React.createElement("span", null, children), iconAfter && /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: iconAfter,
    size: s.icon
  }));
}
Object.assign(__ds_scope, { Button });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Button.jsx", error: String((e && e.message) || e) }); }

// components/core/IconButton.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const SIZES = {
  sm: 44,
  md: 52,
  lg: 60
};
const TONES = {
  plain: {
    bg: 'transparent',
    fg: 'var(--cue-navy)',
    hover: 'var(--navy-050)'
  },
  soft: {
    bg: 'var(--navy-050)',
    fg: 'var(--cue-navy)',
    hover: 'var(--navy-100)'
  },
  solid: {
    bg: 'var(--cue-navy)',
    fg: '#fff',
    hover: 'var(--navy-600)'
  },
  teal: {
    bg: 'var(--cue-teal)',
    fg: '#fff',
    hover: 'var(--teal-700)'
  },
  inverse: {
    bg: 'rgba(255,255,255,.10)',
    fg: '#fff',
    hover: 'rgba(255,255,255,.20)'
  }
};
function IconButton({
  icon,
  label,
  tone = 'plain',
  size = 'md',
  shape = 'circle',
  style,
  ...rest
}) {
  const d = SIZES[size] || SIZES.md;
  const t = TONES[tone] || TONES.plain;
  const [h, setH] = React.useState(false);
  return /*#__PURE__*/React.createElement("button", _extends({
    type: "button",
    "aria-label": label,
    title: label,
    onMouseEnter: () => setH(true),
    onMouseLeave: () => setH(false),
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: d,
      height: d,
      color: t.fg,
      background: h ? t.hover : t.bg,
      border: 'none',
      borderRadius: shape === 'circle' ? '999px' : 'var(--radius-md)',
      cursor: 'pointer',
      transition: 'var(--transition-control)',
      ...style
    }
  }, rest), /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon,
    size: size === 'sm' ? 20 : size === 'lg' ? 28 : 24
  }));
}
Object.assign(__ds_scope, { IconButton });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/IconButton.jsx", error: String((e && e.message) || e) }); }

// components/feedback/StatusAlert.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const TONES = {
  danger: {
    icon: 'triangle-alert',
    bg: 'var(--danger-500)',
    title: 'var(--text-danger)',
    ring: 'var(--danger-100)',
    border: 'var(--danger-100)'
  },
  warning: {
    icon: 'circle-alert',
    bg: 'var(--cue-amber)',
    title: 'var(--text-warning)',
    ring: 'var(--amber-100)',
    border: 'var(--amber-100)'
  },
  safe: {
    icon: 'check',
    bg: 'var(--safe-500)',
    title: 'var(--text-safe)',
    ring: 'var(--safe-100)',
    border: 'var(--safe-100)'
  },
  info: {
    icon: 'info',
    bg: 'var(--cue-teal)',
    title: 'var(--teal-800)',
    ring: 'var(--teal-050)',
    border: 'var(--teal-200)'
  }
};
function StatusAlert({
  tone = 'info',
  title,
  detail,
  chevron = true,
  onClick,
  style,
  ...rest
}) {
  const t = TONES[tone] || TONES.info;
  const [h, setH] = React.useState(false);
  return /*#__PURE__*/React.createElement("div", _extends({
    role: tone === 'danger' ? 'alert' : 'status',
    onClick: onClick,
    onMouseEnter: () => setH(true),
    onMouseLeave: () => setH(false),
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--space-5)',
      background: 'var(--surface-card)',
      border: `1px solid ${t.border}`,
      borderRadius: 'var(--radius-card)',
      padding: 'var(--space-4) var(--space-5)',
      minHeight: 'var(--tap-min)',
      boxShadow: h && onClick ? 'var(--shadow-md)' : 'var(--shadow-sm)',
      cursor: onClick ? 'pointer' : undefined,
      transition: 'box-shadow var(--dur-base) var(--ease-standard)',
      ...style
    }
  }, rest), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 46,
      height: 46,
      flex: '0 0 auto',
      borderRadius: 999,
      background: t.bg,
      boxShadow: `0 0 0 6px ${t.ring}`
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: t.icon,
    size: 24,
    color: tone === 'warning' ? 'var(--cue-navy)' : '#fff'
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      font: 'var(--type-body-strong)',
      color: t.title
    }
  }, title), detail && /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      font: 'var(--type-body)',
      fontSize: 'var(--fs-sm)',
      color: 'var(--text-body)',
      lineHeight: 1.45
    }
  }, detail)), chevron && /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "chevron-right",
    size: 22,
    color: "var(--neutral-300)"
  }));
}
Object.assign(__ds_scope, { StatusAlert });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/StatusAlert.jsx", error: String((e && e.message) || e) }); }

// components/feedback/VoiceStatus.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
function VoiceStatus({
  state = 'listening',
  title,
  detail,
  style,
  ...rest
}) {
  const active = state === 'listening' || state === 'speaking';
  return /*#__PURE__*/React.createElement("div", _extends({
    role: "status",
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--space-5)',
      background: active ? 'var(--cue-teal)' : 'var(--navy-600)',
      color: '#fff',
      borderRadius: 'var(--radius-card)',
      padding: 'var(--space-5)',
      boxShadow: 'var(--shadow-md)',
      ...style
    }
  }, rest), /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'relative',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 56,
      height: 56,
      flex: '0 0 auto',
      borderRadius: 999,
      background: 'rgba(255,255,255,.16)'
    }
  }, active && /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      inset: -6,
      borderRadius: 999,
      border: '2px solid rgba(255,255,255,.45)',
      animation: 'cue-pulse var(--dur-pulse) var(--ease-out) infinite'
    }
  }), /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: state === 'muted' ? 'volume-x' : 'volume-2',
    size: 28,
    color: "#fff"
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      font: 'var(--type-h3)',
      fontSize: 'var(--fs-lg)',
      color: '#fff'
    }
  }, title || (state === 'listening' ? 'Listening…' : state === 'speaking' ? 'Guiding…' : 'Voice off')), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      font: 'var(--type-body)',
      fontSize: 'var(--fs-sm)',
      color: 'rgba(255,255,255,.86)'
    }
  }, detail || "We're guiding you ahead.")), /*#__PURE__*/React.createElement("style", null, '@keyframes cue-pulse{0%{transform:scale(.9);opacity:.9}70%{transform:scale(1.25);opacity:0}100%{opacity:0}}'));
}
Object.assign(__ds_scope, { VoiceStatus });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/VoiceStatus.jsx", error: String((e && e.message) || e) }); }

// components/forms/Checkbox.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
function Checkbox({
  checked = false,
  onChange,
  label,
  description,
  disabled,
  style,
  ...rest
}) {
  return /*#__PURE__*/React.createElement("label", {
    style: {
      display: 'flex',
      alignItems: 'flex-start',
      gap: 'var(--space-4)',
      minHeight: 'var(--tap-min-compact)',
      cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? .55 : 1,
      padding: 'var(--space-2) 0',
      ...style
    }
  }, /*#__PURE__*/React.createElement("input", _extends({
    type: "checkbox",
    checked: checked,
    disabled: disabled,
    onChange: e => onChange && onChange(e.target.checked),
    style: {
      position: 'absolute',
      opacity: 0,
      width: 1,
      height: 1
    }
  }, rest)), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 28,
      height: 28,
      flex: '0 0 auto',
      marginTop: 2,
      borderRadius: 'var(--radius-sm)',
      background: checked ? 'var(--cue-navy)' : 'var(--surface-card)',
      border: `2px solid ${checked ? 'var(--cue-navy)' : 'var(--border-strong)'}`,
      transition: 'var(--transition-control)'
    }
  }, checked && /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "check",
    size: 18,
    color: "#fff"
  })), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      font: 'var(--type-body)',
      color: 'var(--text-body)'
    }
  }, label), description && /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      font: 'var(--type-body)',
      fontSize: 'var(--fs-sm)',
      color: 'var(--text-muted)'
    }
  }, description)));
}
Object.assign(__ds_scope, { Checkbox });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Checkbox.jsx", error: String((e && e.message) || e) }); }

// components/forms/Input.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
function Input({
  label,
  hint,
  error,
  icon,
  id,
  style,
  ...rest
}) {
  const rid = id || React.useId();
  const [focus, setFocus] = React.useState(false);
  const bd = error ? 'var(--danger-500)' : focus ? 'var(--cue-teal)' : 'var(--border-strong)';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--space-3)',
      ...style
    }
  }, label && /*#__PURE__*/React.createElement("label", {
    htmlFor: rid,
    style: {
      font: 'var(--type-label)',
      color: 'var(--text-heading)'
    }
  }, label), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--space-3)',
      minHeight: 'var(--tap-min)',
      padding: '0 var(--space-5)',
      background: 'var(--surface-card)',
      border: `2px solid ${bd}`,
      borderRadius: 'var(--radius-field)',
      boxShadow: focus ? '0 0 0 3px var(--amber-100)' : 'none',
      transition: 'var(--transition-control)'
    }
  }, icon && /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon,
    size: 20,
    color: "var(--neutral-500)"
  }), /*#__PURE__*/React.createElement("input", _extends({
    id: rid,
    onFocus: () => setFocus(true),
    onBlur: () => setFocus(false),
    "aria-invalid": !!error,
    "aria-describedby": hint || error ? rid + '-d' : undefined,
    style: {
      flex: 1,
      border: 'none',
      outline: 'none',
      background: 'transparent',
      font: 'var(--type-body)',
      color: 'var(--text-body)',
      minWidth: 0,
      padding: '14px 0'
    }
  }, rest))), (hint || error) && /*#__PURE__*/React.createElement("span", {
    id: rid + '-d',
    style: {
      font: 'var(--type-body)',
      fontSize: 'var(--fs-sm)',
      color: error ? 'var(--text-danger)' : 'var(--text-muted)'
    }
  }, error || hint));
}
Object.assign(__ds_scope, { Input });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Input.jsx", error: String((e && e.message) || e) }); }

// components/forms/Switch.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
function Switch({
  checked = false,
  onChange,
  label,
  description,
  disabled,
  style,
  ...rest
}) {
  const on = checked;
  return /*#__PURE__*/React.createElement("label", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--space-5)',
      minHeight: 'var(--tap-min)',
      cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? .55 : 1,
      ...style
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      font: 'var(--type-body-strong)',
      color: 'var(--text-heading)'
    }
  }, label), description && /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      font: 'var(--type-body)',
      fontSize: 'var(--fs-sm)',
      color: 'var(--text-muted)'
    }
  }, description)), /*#__PURE__*/React.createElement("input", _extends({
    type: "checkbox",
    role: "switch",
    checked: on,
    disabled: disabled,
    onChange: e => onChange && onChange(e.target.checked),
    style: {
      position: 'absolute',
      opacity: 0,
      width: 1,
      height: 1
    }
  }, rest)), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      position: 'relative',
      width: 62,
      height: 34,
      flex: '0 0 auto',
      background: on ? 'var(--cue-teal)' : 'var(--neutral-300)',
      borderRadius: 999,
      transition: 'background-color var(--dur-base) var(--ease-standard)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      top: 4,
      left: on ? 32 : 4,
      width: 26,
      height: 26,
      background: '#fff',
      borderRadius: 999,
      boxShadow: 'var(--shadow-sm)',
      transition: 'left var(--dur-base) var(--ease-standard)'
    }
  })));
}
Object.assign(__ds_scope, { Switch });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Switch.jsx", error: String((e && e.message) || e) }); }

// components/navigation/AppBar.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
function AppBar({
  title,
  logoSrc,
  leftIcon = 'menu',
  rightIcon = 'settings',
  onLeft,
  onRight,
  style,
  ...rest
}) {
  return /*#__PURE__*/React.createElement("header", _extends({
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--space-4)',
      background: 'var(--surface-brand)',
      color: 'var(--text-on-inverse)',
      padding: 'var(--space-3) var(--space-4)',
      ...style
    }
  }, rest), leftIcon && /*#__PURE__*/React.createElement(__ds_scope.IconButton, {
    icon: leftIcon,
    label: "Menu",
    tone: "inverse",
    onClick: onLeft
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 'var(--space-3)'
    }
  }, logoSrc ? /*#__PURE__*/React.createElement("img", {
    src: logoSrc,
    alt: "Cue",
    style: {
      height: 30,
      width: 'auto',
      display: 'block'
    }
  }) : /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-h3)',
      color: '#fff'
    }
  }, title)), rightIcon && /*#__PURE__*/React.createElement(__ds_scope.IconButton, {
    icon: rightIcon,
    label: "Settings",
    tone: "inverse",
    onClick: onRight
  }));
}
Object.assign(__ds_scope, { AppBar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/AppBar.jsx", error: String((e && e.message) || e) }); }

// components/navigation/ListRow.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
function ListRow({
  icon,
  title,
  detail,
  trailing,
  chevron = true,
  tone = 'default',
  onClick,
  style,
  ...rest
}) {
  const [h, setH] = React.useState(false);
  const discBg = tone === 'teal' ? 'var(--teal-050)' : tone === 'amber' ? 'var(--amber-050)' : 'var(--navy-050)';
  const discFg = tone === 'teal' ? 'var(--cue-teal)' : tone === 'amber' ? 'var(--amber-700)' : 'var(--cue-navy)';
  return /*#__PURE__*/React.createElement("div", _extends({
    onClick: onClick,
    onMouseEnter: () => setH(true),
    onMouseLeave: () => setH(false),
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--space-5)',
      minHeight: 'var(--tap-min)',
      padding: 'var(--space-4) var(--space-5)',
      background: h && onClick ? 'var(--neutral-050)' : 'var(--surface-card)',
      borderBottom: '1px solid var(--border-subtle)',
      cursor: onClick ? 'pointer' : undefined,
      transition: 'background-color var(--dur-fast) var(--ease-standard)',
      ...style
    }
  }, rest), icon && /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 42,
      height: 42,
      flex: '0 0 auto',
      borderRadius: 999,
      background: discBg
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon,
    size: 22,
    color: discFg
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      font: 'var(--type-body-strong)',
      color: 'var(--text-heading)'
    }
  }, title), detail && /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      font: 'var(--type-body)',
      fontSize: 'var(--fs-sm)',
      color: 'var(--text-muted)'
    }
  }, detail)), trailing, chevron && /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "chevron-right",
    size: 22,
    color: "var(--neutral-300)"
  }));
}
Object.assign(__ds_scope, { ListRow });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/ListRow.jsx", error: String((e && e.message) || e) }); }

// components/navigation/TabBar.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
function TabBar({
  items = [],
  value,
  onChange,
  style,
  ...rest
}) {
  return /*#__PURE__*/React.createElement("nav", _extends({
    style: {
      display: 'grid',
      gridAutoFlow: 'column',
      gridAutoColumns: '1fr',
      background: 'var(--surface-card)',
      borderTop: '1px solid var(--border-subtle)',
      padding: 'var(--space-2) var(--space-2) var(--space-3)',
      ...style
    }
  }, rest), items.map(it => {
    const on = it.id === value;
    return /*#__PURE__*/React.createElement("button", {
      key: it.id,
      type: "button",
      onClick: () => onChange && onChange(it.id),
      "aria-current": on ? 'page' : undefined,
      style: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        minHeight: 'var(--tap-min)',
        border: 'none',
        background: 'transparent',
        color: on ? 'var(--cue-navy)' : 'var(--neutral-500)',
        cursor: 'pointer',
        font: 'var(--type-label)',
        fontSize: 'var(--fs-xs)',
        transition: 'color var(--dur-fast) var(--ease-standard)'
      }
    }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
      name: it.icon,
      size: 24
    }), /*#__PURE__*/React.createElement("span", null, it.label), /*#__PURE__*/React.createElement("span", {
      style: {
        width: 22,
        height: 3,
        borderRadius: 999,
        background: on ? 'var(--cue-amber)' : 'transparent'
      }
    }));
  }));
}
Object.assign(__ds_scope, { TabBar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/TabBar.jsx", error: String((e && e.message) || e) }); }

// ui_kits/cue-app/AppShell.jsx
try { (() => {
const {
  AppBar,
  TabBar
} = window.CueDesignSystem_7dbac3;
function AppShell() {
  const [onboarded, setOnboarded] = React.useState(false);
  const [tab, setTab] = React.useState('home');
  const screens = {
    home: /*#__PURE__*/React.createElement(HomeScreen, null),
    places: /*#__PURE__*/React.createElement(PlacesScreen, null),
    history: /*#__PURE__*/React.createElement(PlacesScreen, {
      history: true
    }),
    you: /*#__PURE__*/React.createElement(SettingsScreen, null)
  };
  return /*#__PURE__*/React.createElement("div", {
    className: "phone"
  }, /*#__PURE__*/React.createElement("div", {
    className: "statusbar"
  }, /*#__PURE__*/React.createElement("span", null, "9:41"), /*#__PURE__*/React.createElement("span", null, "Cue \xB7 live")), onboarded ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(AppBar, {
    logoSrc: "../../assets/cue-lockup-inverse.png",
    onLeft: () => {},
    onRight: () => setTab('you')
  }), /*#__PURE__*/React.createElement("div", {
    className: "screen"
  }, screens[tab]), /*#__PURE__*/React.createElement(TabBar, {
    value: tab,
    onChange: setTab,
    items: [{
      id: 'home',
      label: 'Home',
      icon: 'house'
    }, {
      id: 'places',
      label: 'Places',
      icon: 'map-pin'
    }, {
      id: 'history',
      label: 'History',
      icon: 'clock'
    }, {
      id: 'you',
      label: 'You',
      icon: 'user'
    }]
  })) : /*#__PURE__*/React.createElement(OnboardingScreen, {
    onDone: () => setOnboarded(true)
  }));
}
Object.assign(window, {
  AppShell
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/cue-app/AppShell.jsx", error: String((e && e.message) || e) }); }

// ui_kits/cue-app/HomeScreen.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const {
  VoiceStatus,
  StatusAlert,
  Button,
  Card,
  Badge,
  Icon,
  IconButton
} = window.CueDesignSystem_7dbac3;
const FEED = [{
  tone: 'danger',
  title: 'Obstacle Ahead',
  detail: 'Chair detected 2 meters ahead.'
}, {
  tone: 'safe',
  title: 'Path Clear',
  detail: 'You can continue straight.'
}, {
  tone: 'warning',
  title: 'Crowded Area',
  detail: 'Slow down, several people nearby.'
}, {
  tone: 'safe',
  title: 'Kerb in 4 meters',
  detail: 'Step down when you reach it.'
}];
function HomeScreen() {
  const [live, setLive] = React.useState(true);
  const [n, setN] = React.useState(2);
  const feed = FEED.slice(0, n);
  return /*#__PURE__*/React.createElement("div", {
    className: "pad"
  }, /*#__PURE__*/React.createElement(VoiceStatus, {
    state: live ? 'listening' : 'muted',
    detail: live ? "We're guiding you ahead." : 'Tap resume to start alerts again.'
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 'var(--space-3)',
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement(Button, {
    tone: live ? 'outline' : 'secondary',
    size: "sm",
    icon: live ? 'pause' : 'play',
    onClick: () => setLive(!live)
  }, live ? 'Pause' : 'Resume'), /*#__PURE__*/React.createElement(Button, {
    tone: "ghost",
    size: "sm",
    icon: "rotate-ccw",
    onClick: () => setN(2)
  }, "Repeat"), /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 'auto'
    }
  }, /*#__PURE__*/React.createElement(Badge, {
    tone: live ? 'teal' : 'neutral',
    size: "sm"
  }, live ? 'Live' : 'Paused'))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "cue-overline"
  }, "Now detecting"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gap: 'var(--space-3)',
      marginTop: 'var(--space-3)'
    }
  }, feed.map((a, i) => /*#__PURE__*/React.createElement(StatusAlert, _extends({
    key: i
  }, a, {
    onClick: () => {}
  })))), n < FEED.length && /*#__PURE__*/React.createElement(Button, {
    tone: "ghost",
    size: "sm",
    iconAfter: "chevron-down",
    onClick: () => setN(FEED.length),
    style: {
      marginTop: 'var(--space-3)'
    }
  }, "More alerts")), /*#__PURE__*/React.createElement(Card, {
    tone: "default",
    padding: "md",
    interactive: true,
    onClick: () => {}
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--space-4)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 44,
      height: 44,
      borderRadius: 999,
      background: 'var(--navy-050)'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "navigation",
    size: 22,
    color: "var(--cue-navy)"
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      font: 'var(--type-body-strong)',
      color: 'var(--text-heading)'
    }
  }, "Walking to College"), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      font: 'var(--type-body)',
      fontSize: 'var(--fs-sm)',
      color: 'var(--text-muted)'
    }
  }, "640 m left \xB7 8 min")), /*#__PURE__*/React.createElement(IconButton, {
    icon: "square",
    label: "End route",
    tone: "soft",
    size: "sm"
  }))));
}
Object.assign(window, {
  HomeScreen
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/cue-app/HomeScreen.jsx", error: String((e && e.message) || e) }); }

// ui_kits/cue-app/OnboardingScreen.jsx
try { (() => {
const {
  Button,
  Checkbox,
  Card,
  Icon
} = window.CueDesignSystem_7dbac3;
function OnboardingScreen({
  onDone
}) {
  const [cam, setCam] = React.useState(false);
  const [voice, setVoice] = React.useState(true);
  return /*#__PURE__*/React.createElement("div", {
    className: "screen",
    style: {
      background: 'var(--cue-navy)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "pad",
    style: {
      minHeight: '100%',
      alignContent: 'start',
      gap: 'var(--space-7)',
      padding: 'var(--space-8) var(--space-6)'
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: "../../assets/cue-lockup-inverse.png",
    alt: "Cue \u2014 Guiding you. Every step.",
    style: {
      width: 200
    }
  }), /*#__PURE__*/React.createElement("h1", {
    style: {
      color: '#fff',
      font: 'var(--type-h1)'
    }
  }, "Move freely, on your own"), /*#__PURE__*/React.createElement("p", {
    style: {
      color: 'var(--text-on-inverse-muted)',
      font: 'var(--type-body)',
      margin: 0
    }
  }, "Cue uses your camera to detect obstacles and read your surroundings, then speaks short alerts so you decide where to move next."), /*#__PURE__*/React.createElement(Card, {
    tone: "brand",
    elevation: "none",
    style: {
      border: '1px solid var(--border-inverse)',
      display: 'grid',
      gap: 'var(--space-3)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--space-3)',
      color: '#fff',
      font: 'var(--type-label)'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "shield-check",
    size: 20,
    color: "var(--cue-amber)"
  }), "Two permissions to set up"), /*#__PURE__*/React.createElement("div", {
    style: {
      background: '#fff',
      borderRadius: 'var(--radius-md)',
      padding: 'var(--space-3) var(--space-4)'
    }
  }, /*#__PURE__*/React.createElement(Checkbox, {
    label: "Allow camera access",
    description: "Needed to detect obstacles ahead",
    checked: cam,
    onChange: setCam
  }), /*#__PURE__*/React.createElement(Checkbox, {
    label: "Allow voice alerts",
    description: "Cue speaks what it sees",
    checked: voice,
    onChange: setVoice
  }))), /*#__PURE__*/React.createElement(Button, {
    tone: "accent",
    size: "lg",
    fullWidth: true,
    icon: "play",
    disabled: !cam,
    onClick: onDone
  }, "Start guiding"), /*#__PURE__*/React.createElement("button", {
    onClick: onDone,
    style: {
      background: 'none',
      border: 'none',
      color: 'var(--cue-amber)',
      font: 'var(--type-label)',
      cursor: 'pointer',
      padding: 'var(--space-3)'
    }
  }, "Skip for now")));
}
Object.assign(window, {
  OnboardingScreen
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/cue-app/OnboardingScreen.jsx", error: String((e && e.message) || e) }); }

// ui_kits/cue-app/PlacesScreen.jsx
try { (() => {
const {
  Card,
  ListRow,
  Input,
  Badge,
  Button
} = window.CueDesignSystem_7dbac3;
const PLACES = [{
  icon: 'house',
  title: 'Home',
  detail: '12 Nehru Road',
  badge: 'Mapped',
  tone: 'default'
}, {
  icon: 'briefcase',
  title: 'College',
  detail: 'Route learned 3 days ago',
  badge: 'Mapped',
  tone: 'teal'
}, {
  icon: 'shopping-bag',
  title: 'Market',
  detail: 'Crowded after 6 pm',
  badge: 'Busy',
  tone: 'amber'
}];
const HISTORY = [{
  icon: 'triangle-alert',
  title: 'Obstacle — chair',
  detail: 'Today, 9:41 · Nehru Road',
  tone: 'amber'
}, {
  icon: 'check',
  title: 'Path clear',
  detail: 'Today, 9:39 · Nehru Road',
  tone: 'teal'
}, {
  icon: 'users',
  title: 'Crowded area',
  detail: 'Yesterday, 6:12 pm · Market',
  tone: 'amber'
}];
function PlacesScreen({
  history
}) {
  const rows = history ? HISTORY : PLACES;
  return /*#__PURE__*/React.createElement("div", {
    className: "pad"
  }, !history && /*#__PURE__*/React.createElement(Input, {
    label: "Where are you going?",
    icon: "search",
    placeholder: "Search a place or route",
    hint: "Say it or type it."
  }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "cue-overline"
  }, history ? 'Alert history' : 'Saved places'), /*#__PURE__*/React.createElement(Card, {
    padding: "none",
    style: {
      overflow: 'hidden',
      marginTop: 'var(--space-3)'
    }
  }, rows.map((r, i) => /*#__PURE__*/React.createElement(ListRow, {
    key: r.title,
    icon: r.icon,
    title: r.title,
    detail: r.detail,
    tone: r.tone,
    trailing: r.badge ? /*#__PURE__*/React.createElement(Badge, {
      tone: r.badge === 'Mapped' ? 'safe' : 'warning',
      size: "sm"
    }, r.badge) : null,
    onClick: () => {},
    style: i === rows.length - 1 ? {
      borderBottom: 'none'
    } : undefined
  })))), !history && /*#__PURE__*/React.createElement(Button, {
    tone: "secondary",
    size: "md",
    fullWidth: true,
    icon: "plus"
  }, "Add a place"));
}
Object.assign(window, {
  PlacesScreen
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/cue-app/PlacesScreen.jsx", error: String((e && e.message) || e) }); }

// ui_kits/cue-app/SettingsScreen.jsx
try { (() => {
const {
  Card,
  Switch,
  ListRow,
  Button,
  Badge
} = window.CueDesignSystem_7dbac3;
function SettingsScreen() {
  const [voice, setVoice] = React.useState(true);
  const [vibe, setVibe] = React.useState(true);
  const [detail, setDetail] = React.useState(false);
  return /*#__PURE__*/React.createElement("div", {
    className: "pad"
  }, /*#__PURE__*/React.createElement(Card, {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--space-5)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 52,
      height: 52,
      borderRadius: 999,
      background: 'var(--cue-navy)',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: '#fff',
      font: 'var(--type-h3)'
    }
  }, "A"), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      font: 'var(--type-body-strong)',
      color: 'var(--text-heading)'
    }
  }, "Aarav"), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      font: 'var(--type-body)',
      fontSize: 'var(--fs-sm)',
      color: 'var(--text-muted)'
    }
  }, "Guardian: Meera")), /*#__PURE__*/React.createElement(Badge, {
    tone: "teal",
    size: "sm"
  }, "Voice on")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "cue-overline"
  }, "Alerts"), /*#__PURE__*/React.createElement(Card, {
    style: {
      marginTop: 'var(--space-3)',
      display: 'grid'
    }
  }, /*#__PURE__*/React.createElement(Switch, {
    label: "Voice alerts",
    description: "Speak obstacles as they are detected",
    checked: voice,
    onChange: setVoice
  }), /*#__PURE__*/React.createElement(Switch, {
    label: "Vibration",
    description: "Buzz on high-risk obstacles",
    checked: vibe,
    onChange: setVibe
  }), /*#__PURE__*/React.createElement(Switch, {
    label: "Detailed descriptions",
    description: "Longer sentences about surroundings",
    checked: detail,
    onChange: setDetail
  }))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "cue-overline"
  }, "Support"), /*#__PURE__*/React.createElement(Card, {
    padding: "none",
    style: {
      overflow: 'hidden',
      marginTop: 'var(--space-3)'
    }
  }, /*#__PURE__*/React.createElement(ListRow, {
    icon: "volume-2",
    title: "Voice and speed",
    detail: "Female \xB7 normal",
    onClick: () => {}
  }), /*#__PURE__*/React.createElement(ListRow, {
    icon: "phone",
    title: "Emergency contact",
    detail: "Meera \xB7 98xx xx xx12",
    tone: "amber",
    onClick: () => {}
  }), /*#__PURE__*/React.createElement(ListRow, {
    icon: "help-circle",
    title: "How Cue works",
    onClick: () => {},
    style: {
      borderBottom: 'none'
    }
  }))), /*#__PURE__*/React.createElement(Button, {
    tone: "outline",
    fullWidth: true,
    icon: "log-out"
  }, "Sign out"));
}
Object.assign(window, {
  SettingsScreen
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/cue-app/SettingsScreen.jsx", error: String((e && e.message) || e) }); }

__ds_ns.Badge = __ds_scope.Badge;

__ds_ns.Button = __ds_scope.Button;

__ds_ns.Card = __ds_scope.Card;

__ds_ns.Icon = __ds_scope.Icon;

__ds_ns.IconButton = __ds_scope.IconButton;

__ds_ns.StatusAlert = __ds_scope.StatusAlert;

__ds_ns.VoiceStatus = __ds_scope.VoiceStatus;

__ds_ns.Checkbox = __ds_scope.Checkbox;

__ds_ns.Input = __ds_scope.Input;

__ds_ns.Switch = __ds_scope.Switch;

__ds_ns.AppBar = __ds_scope.AppBar;

__ds_ns.ListRow = __ds_scope.ListRow;

__ds_ns.TabBar = __ds_scope.TabBar;

})();
