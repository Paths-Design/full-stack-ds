import { formCases } from "./forms.mjs";

function valid() {
  const names = ["", "account", "accepted", "explicit", "inactive", "city", "alerts", "plan", "emptyPlan"];
  const initial = ["", "", "on", "yes", "never", "", "yes", "a", ""];
  const filled = ["unused", "نور", "on", "yes", "never", "دبي", "yes", "a", ""];
  const base = formCases.map(([id], i) => ({ case: id, name: names[i], value: initial[i], checked: false,
    disabled: i === 4, valid: ![1, 5].includes(i), associated: true, innerAssociated: true, attributes: { name: names[i] || null, type: null, placeholder: null } }));
  const report = { controlled: controlled(), errors: [], stages: ["initial", "filled", "reset", "reassociated", "disabled", "restored"].map(stage => {
    const active = ["filled", "reassociated", "disabled", "restored"].includes(stage);
    const data = stage === "disabled" ? [] : active ?
      [["account", "نور"], ["accepted", "on"], ["explicit", "yes"], ["city", "دبي"], ["alerts", "yes"], ["plan", "a"], ["emptyPlan", ""]] : [["account", ""], ["city", ""]];
    const native = { valid: active, data, controls: base.map((c, i) => ({ ...c, value: active ? filled[i] : initial[i], checked: active && [2, 3, 6, 7, 8].includes(i), valid: active || c.valid, disabled: stage === "disabled" || c.disabled })) };
    return { stage, native, library: structuredClone(native), otherLibrary: [], otherNative: [] };
  }) };
  const entries = [["emptyDefault",""],["acceptedEmpty",""],["acceptedOther","x"]];
  const radioRequests = [["emptyDefault","x"],["acceptedEmpty","x"],["acceptedOther",""]];
  const selected = [true,false,true,false,false,true];
  const initialRadio = {owner: "radio-original", checked: [...selected], data: structuredClone(entries), requests: []};
  const edited = {owner: initialRadio.owner, checked: [false,true,true,false,false,true],
    data: [["emptyDefault","x"],["acceptedEmpty",""],["acceptedOther","x"]], requests: [["emptyDefault","x"]]};
  const moved = {...structuredClone(edited), owner: "radio-new"};
  report.radio = {
    newOwner: {
      initial: initialRadio, edited, moved, previous: [], oldReset: structuredClone(moved), canceled: structuredClone(moved),
      immediate: structuredClone(entries),
      reset: {...structuredClone(initialRadio), owner: moved.owner, requests: [["emptyDefault","x"]]},
      again: {...structuredClone(moved), requests: [["emptyDefault","x"],["emptyDefault","x"]]},
    },
    initial: { checked: selected, data: entries, requests: [] },
    edited: { checked: [false,true,true,false,false,true], data: [["emptyDefault","x"],["acceptedEmpty",""],["acceptedOther","x"]], requests: radioRequests },
    immediate: structuredClone(entries),
    reset: { checked: [...selected], data: structuredClone(entries), requests: structuredClone(radioRequests) },
  };
  report.shadow = {
    initial: { value: "أول", data: [["shadow", "أول"]], changes: [] },
    edited: { value: "تعديل", data: [["shadow", "تعديل"]], changes: ["تعديل"] },
    canceled: { value: "تعديل", data: [["shadow", "تعديل"]], changes: ["تعديل"] },
    trustedCanceled: { value: "تعديل", data: [["shadow", "تعديل"]], changes: ["تعديل"], prevented: "true" },
    immediate: [["shadow", "أول"]],
    reset: { value: "أول", data: [["shadow", "أول"]], changes: ["تعديل"] },
    beforeMove: { value: "جديد", data: [["shadow", "جديد"]], changes: ["تعديل", "جديد"] },
    afterMove: { value: "جديد", data: [["shadow", "جديد"]], changes: ["تعديل", "جديد"] },
    movedReset: { value: "أول", data: [["shadow", "أول"]], changes: ["تعديل", "جديد"], trusted: "true" },
  };
  report.immediateReset = { library: [["account", ""], ["city", ""]], native: [["account", ""], ["city", ""]] };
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
    immediateReset: structuredClone(initial),
    nullable: { initial: [], refused: [], restored: [], calls: [[2031, 3, 10]] },
    trusted: {
      events: [{ trusted: true, canceled: true }, { trusted: true, canceled: false }],
      canceled: {
        data: [["stay","2031-03-10"],["code","006"]], fields: ["0","0","6",""],
        selected: ["2031-03-10"], changes: ["001","0012","006"],
      },
      reset: { data: structuredClone(initial), fields: [...blank],
        selected: ["2031-03-07","2031-03-08","2031-03-09"], changes: ["001","0012","006"] },
      edited: { data: [...initial.slice(0,2),["code","007"]], fields: ["0","0","7",""],
        selected: ["2031-03-07","2031-03-08","2031-03-09"], changes: ["001","0012","006","007"] },
      rangeCalls: [[[2031,3,10]], [[2031,3,10],[2031,3,12]], [[2031,3,10]]],
      completions: ["0012"],
    },
    range: {
      partial: [["stay", "2031-03-10"], ["code", "0012"]],
      edited: [["stay", "2031-03-10"], ["stay", "2031-03-12"], ["code", "0012"]],
      calls: [[[2031,3,10]], [[2031,3,10],[2031,3,12]]],
    },
    canceled: {
      immediate: [["stay", "2031-03-10"], ["stay", "2031-03-12"], ["code", "0012"]],
      settled: [["stay", "2031-03-10"], ["stay", "2031-03-12"], ["code", "0012"]],
      fields: ["0","0","1","2"],
    },
    moved: { previous: [], current: [["stay", "2031-03-10"], ["stay", "2031-03-12"], ["code", "0012"]], fields: ["0","0","1","2"] },
    afterReset: {
      requested: { fields: ["0","0","1",""], events: [["change","0012"],["complete","0012"],["change","0013"]] },
      restored: { fields: ["0","0","1",""], events: [["change","0012"],["complete","0012"],["change","0013"]] },
      external: { fields: ["0","0","1","3"], events: [["change","0012"],["complete","0012"],["change","0013"]] },
      canceled: { fields: ["0","0","1","4"], events: [["change","0012"],["complete","0012"],["change","0013"],["change","0014"],["complete","0014"]] },
    },
    editing: {
      rejected: { fields: ["", "", "", ""], focus: 0, mode: "numeric", events: [] },
      composing: { focus: 0, events: [] },
      accepted: { fields: ["0", "", "", ""], focus: 1, mode: "numeric", events: [["change", "0"]] },
      navigation: [0, 1],
      backspace: { fields: ["", "", "", ""], focus: 0, mode: "numeric", events: [["change", "0"], ["change", ""]] },
      paste: { fields: ["0", "b", "C", "2"], focus: 3, mode: "text", events: [["change", "0bC2"], ["complete", "0bC2"]] },
      corrected: { fields: ["0", "b", "C", "9"], focus: 3, mode: "text", events: [["change", "0bC2"], ["complete", "0bC2"], ["change", "0bC9"], ["complete", "0bC9"]] },
      refused: { fields: ["0", "0", "1", ""], focus: 3, mode: "numeric", events: [["change", "0012"]] },
      pending: { fields: ["0", "0", "1", ""], focus: 3, mode: "numeric", events: [["change", "0012"]] },
      deferred: { fields: ["0", "0", "1", "2"], focus: 3, mode: "numeric", events: [["change", "0012"], ["complete", "0012"]] },
      readOnly: { fields: ["0", "0", "", ""], focus: 2, mode: "numeric", events: [] },
    },
  };
}

export { valid, controlled, validComposite, digits, completed };
