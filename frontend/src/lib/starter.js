export function starterCode(language, fn, params = []) {
  const args = params.join(", ");
  if (language === "javascript") {
    return `function ${fn}(${args}) {\n  // Write your solution here\n  \n}\n`;
  }
  return `def ${fn}(${args}):\n    # Write your solution here\n    pass\n`;
}

export const LANGUAGES = [
  { id: "python", label: "Python" },
  { id: "javascript", label: "JavaScript" },
];
