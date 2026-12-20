import { formCases } from "./forms.mjs";

function valid() {
  const names = ["", "account", "accepted", "explicit", "inactive", "city", "alerts", "plan"];
  const initial = ["", "", "on", "yes", "never", "", "yes", "a"];
  const filled = ["unused", "نور", "on", "yes", "never", "دبي", "yes", "a"];
  const base = formCases.map(([id], i) => ({ case: id, name: names[i], value: initial[i], checked: false,
    disabled: i === 4, valid: ![1, 5].includes(i), associated: true, attributes: { name: names[i] || null, type: null, placeholder: null } }));
  const report = { controlled: controlled(), errors: [], stages: ["initial", "filled", "reset", "reassociated", "disabled", "restored"].map(stage => {
    const active = ["filled", "reassociated", "disabled", "restored"].includes(stage);
    const data = stage === "disabled" ? [] : active ?
      [["account", "نور"], ["accepted", "on"], ["explicit", "yes"], ["city", "دبي"], ["alerts", "yes"], ["plan", "a"]] : [["account", ""], ["city", ""]];
    const native = { valid: active, data, controls: base.map((c, i) => ({ ...c, value: active ? filled[i] : initial[i], checked: active && [2, 3, 6, 7].includes(i), valid: active || c.valid, disabled: stage === "disabled" || c.disabled })) };
    return { stage, native, library: structuredClone(native), otherLibrary: [], otherNative: [] };
  }) };
  report.canceled = { ...structuredClone(report.stages[1]), stage: "canceled" };
  report.resetCallbacks = { filled: [["account","نور"],["accepted",true]], canceled: [["account","نور"],["accepted",true]], reset: [["account","نور"],["accepted",true]] };
  return report;
}
function controlled() {
  const requests=[["text","رفض"],["gate",true]];
  return {
    refused:{values:["دبي",false],data:[["controlledText","دبي"]],requests},
    accepted:{values:["قبول",true],data:[["controlledText","قبول"],["controlledGate","on"]],requests:structuredClone(requests)},
    reset:{values:["قبول",true],data:[["controlledText","قبول"],["controlledGate","on"]],requests:structuredClone(requests)},
    explicit:{owner:[],remote:[["account","نور"]]},
    disabledDefault:{disabled:true,value:"never"},
  };
}
const initial = [["stay", "2031-03-07"], ["stay", "2031-03-09"], ["code", "00"]];
const completed = [...initial.slice(0, 2), ["code", "0012"]];
const blank = ["0", "0", "", ""];
const digits = ["0", "0", "1", "2"];
function validComposite() {
  return {
    stages: [
      ["initial", initial, blank], ["completed", completed, digits], ["disabled", [], digits],
      ["restored", completed, digits], ["reset", initial, blank],
    ].map(([stage, data, fields]) => ({ stage, data, fields })),
    changes: ["001", "0012"],
    completions: ["0012"],
  };
}

export { valid, controlled, validComposite, digits, completed };
