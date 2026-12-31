import type { Row } from "./model";
const topics: Row = {
  Fertility: "生育 总和生育率 生育率",
  "Fertility Preferences": "生育意愿",
  "Family Planning": "计划生育 避孕",
  Marriage: "婚姻",
  "Sexual Activity": "性行为",
  "Infant and Child Mortality": "婴儿 儿童死亡率 五岁以下死亡率 新生儿死亡率",
  "Adult and Maternal Mortality": "成人 孕产妇死亡率",
  "Reproductive Health": "生殖健康 母婴健康 产前检查 分娩",
  "Child Health": "儿童健康 疫苗 免疫 发热 腹泻",
  "Child Nutrition": "儿童营养 喂养 母乳",
  "Adult Nutrition": "成人营养",
  Malaria: "疟疾",
  "HIV/AIDS": "艾滋病",
  "Adult Health": "成人健康",
  "Women's Empowerment": "女性赋权",
  Communication: "传播",
  "Domestic Violence": "家庭暴力",
  "Female Genital Cutting": "女性割礼",
  Fistula: "瘘管",
  "Child Protection": "儿童保护",
  Education: "教育",
  Employment: "就业",
  "Water and Sanitation": "饮用水 卫生 环境",
  "Household Characteristics": "家庭特征 家庭环境",
  "Survey Characteristics": "调查特征",
};
const keywords: Row = {
  总和生育率: "total fertility rate",
  五岁以下死亡率: "under-five mortality",
  婴儿死亡率: "infant mortality",
  新生儿死亡率: "neonatal mortality",
  贫血: "anemia",
  发热: "fever",
  腹泻: "diarrhea",
  消瘦: "wast",
  生长迟缓: "stunt",
  母乳: "breastfeed",
  饮用水: "drinking water",
  电力: "electricity",
  疫苗: "vaccin",
  吸烟: "smok",
  避孕: "contracept",
  疟疾: "malaria",
  肥胖: "obes",
  肺炎: "pneumonia",
  产前: "antenatal",
  营养不良: "malnutri",
};

export function indicatorMatches(x: Row, term: string) {
  return [
    x.Label,
    x.IndicatorId,
    x.Level1,
    x.Level2,
    x.ShortName,
    topics[x.Level1],
  ]
    .join(" ")
    .toLowerCase()
    .includes(Object.hasOwn(keywords, term) ? keywords[term] : term);
}
