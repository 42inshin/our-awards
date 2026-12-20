import { View } from "./game";
export const preview: View = {
  title: "우리들의 연말 시상식",
  names: ["지우", "도윤", "하린", "민재", "유나", "준호"],
  awards: ["올해의 웃음 제조기상", "올해의 다정상", "올해의 대상"],
  self: false,
  deadline: 0,
  closed: 1,
  changed: 0,
  step: 0,
  me: 0,
  codes: [],
  notice: "",
  status: "live",
  ballotVersion: 0,
  joined: [],
  spotlight: 0,
  count: 0,
  photos: Array.from({ length: 6 }, (_, i) => "preview-" + i),
  submitted: Array(6).fill(true),
  mine: null,
  results: [
    {
      nominees: ["지우", "도윤", "하린"],
      winners: ["하린"],
      messages: ["회의 중에 웃음 참느라 혼난 게 한두 번이 아니야."],
    },
    {
      nominees: ["민재", "유나", "준호"],
      winners: ["민재", "유나"],
      messages: ["말없이 챙겨 준 따뜻한 커피, 아직도 기억해."],
    },
    {
      nominees: ["도윤", "하린", "준호"],
      winners: ["준호"],
      messages: ["네 덕분에 올해도 우리 모두가 모일 수 있었어."],
    },
  ],
};
