import { useRef } from "react";
import Editor from "@monaco-editor/react";
import { Loader2 } from "lucide-react";

const WARM_LATTE = {
  base: "vs",
  inherit: true,
  rules: [
    { token: "comment", foreground: "94887D", fontStyle: "italic" },
    { token: "keyword", foreground: "C15C24", fontStyle: "bold" },
    { token: "string", foreground: "2C8259" },
    { token: "number", foreground: "7A6AD8" },
    { token: "type", foreground: "2969A8" },
    { token: "delimiter", foreground: "685E55" },
  ],
  colors: {
    "editor.background": "#FBF8F3",
    "editor.foreground": "#241E19",
    "editor.lineHighlightBackground": "#F3EDE2",
    "editor.selectionBackground": "#EAE0D2",
    "editorCursor.foreground": "#D97236",
    "editorLineNumber.foreground": "#BDAFA0",
    "editorLineNumber.activeForeground": "#685E55",
    "editorIndentGuide.background": "#EAE2D5",
  },
};

export default function CodeEditor({ language, value, onChange, onRun }) {
  const runRef = useRef(onRun);
  runRef.current = onRun;

  return (
    <Editor
      height="100%"
      language={language}
      value={value}
      onChange={(v) => onChange(v ?? "")}
      theme="warm-latte"
      beforeMount={(monaco) => monaco.editor.defineTheme("warm-latte", WARM_LATTE)}
      onMount={(editor, monaco) => {
        editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runRef.current());
      }}
      loading={<Loader2 className="w-6 h-6 animate-spin text-terracotta" />}
      options={{
        fontFamily: "JetBrains Mono, monospace",
        fontSize: 14,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        padding: { top: 14 },
        tabSize: language === "python" ? 4 : 2,
        automaticLayout: true,
      }}
    />
  );
}
