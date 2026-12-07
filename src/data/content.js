export const NPCS = {
  shenmo: {
    id: 'shenmo',
    name: '沈陌',
    persona: '催债人',
    lines: {
      greet: '一百二十万。现金，或进桌。衡定会外围资格赛——「少数决断」。',
      ask_rule: '很简单：大家报数，最接近平均数乘以零点八的人赢。别想太多。',
      ask_hidden: '隐藏规则？裁判只执行写在纸上的。纸上没有的，就不存在。',
      after_clue: '……那张残页？废纸。第三轮也不会变。',
      push: '门在巷尾。赢了债务砍半；输了翻倍，名字进档案。'
    }
  },
  agui: {
    id: 'agui',
    name: '阿鬼',
    persona: '情报贩',
    lines: {
      greet: '信息收费。半真半假也算货。',
      sell: '三千块：第三轮的系数……不是零点八。具体是多少？你自己去印证。',
      poor: '现金不够。我可不做人情。'
    }
  },
  zhou: {
    id: 'zhou',
    name: '周衡',
    persona: '赌徒',
    lines: {
      table: '合作吧。前两轮都报五十，第三轮再谈。'
    }
  }
};

export const QUEST = {
  id: 'ch1_debt',
  title: '第一章 · 债务',
  steps: [
    { id: 'talk_shen', text: '与沈陌对话，弄清赌局条件' },
    { id: 'find_clue', text: '调查巷内《催债通知》残页' },
    { id: 'optional_info', text: '（可选）向阿鬼购买情报' },
    { id: 'enter_gamble', text: '进入地下酒吧，完成「少数决断」' }
  ]
};
