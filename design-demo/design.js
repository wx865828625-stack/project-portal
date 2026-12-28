(() => {
  'use strict';

  // Original fictional cases. Checklist selections live only in this page instance.
  const phase = (title, owner, deliverable, example, checks, prompt) =>
    ({title, owner, deliverable, example, checks, prompt});
  const cases = [
    {
      industry: '软件服务', scenario: '「晴窗预约」：为共享画室做一个预约小工具，先试点一个房间，再决定是否推广。',
      phases: [
        phase('界定预约规则', '产品负责人', '预约规则说明',
          '试点只开放水彩室。已被预约的时段不能再次选择；使用者可在开始前取消。',
          ['写明试点房间与开放时段', '用两个重叠预约举例说明冲突如何处理'],
          '请扮演使用画室的人，列出上述预约规则中最容易产生歧义的一句话，给出改写和测试例子。'),
        phase('验证预约流程', '测试负责人', '试用检查记录',
          '为同一时段同时提交两笔预约，记录各自收到的提示与最终时段状态。',
          ['完成同一时段的冲突测试', '确认取消后该时段能够再次预约'],
          '根据预约、冲突、取消三种操作设计检查表，每行列出前提、操作和预期提示。'),
        phase('评估试点', '运营负责人', '试点复盘单',
          '示例记录：多位访客找不到取消入口。先调整入口文案，再安排下一轮观察。',
          ['记录一项有具体表现的使用问题', '为改进项指定负责人和复查时间'],
          '把试点观察分成事实、待确认原因和改进动作；如果证据不足，不要代填原因。')
      ]
    },
    {
      industry: '文化展览', scenario: '「纸上风景」：为社区展厅筹备一场纸艺展，跟踪从策展到试开放的关键交付。',
      phases: [
        phase('确定参观动线', '策展人', '动线草图',
          '入口先看折纸山谷，再经过纸影长廊，最后到达体验桌；草图标出每段的观看方向。',
          ['标明入口、出口和体验桌的位置', '走查主路线并记录一处转向提示'],
          '按首次到访者的视角阅读动线说明，指出哪里可能走错，以及该处标牌应回答的问题。'),
        phase('核对展签', '展陈编辑', '展签校样清单',
          '把作品代号“青坡”对应到山谷区 02 号展位，核实标题、材料与摆放位置。',
          ['每张展签匹配到唯一展位', '逐件核对作品标题和材料说明'],
          '把展签校样整理为复核清单，分别列出作品代号、展位和缺少的字段。'),
        phase('试开放走查', '现场统筹', '试开放问题单',
          '模拟访客从纸影长廊回到体验桌，记录看不到指示牌的观察位置。',
          ['从入口到出口完整走查一遍', '为每个待改路标记录位置与复核人'],
          '用“观察地点—看到的现象—需要复核的改动”整理试开放笔记，不推测客流量。')
      ]
    },
    {
      industry: '智能零售', scenario: '「松果小铺」：在虚构文具店试行补货提醒，用一组虚构货架记录检验规则是否好用。',
      phases: [
        phase('设定提醒条件', '品类负责人', '补货规则卡',
          '以彩纸为例：货架剩余少于 3 包才提醒；等于 3 包时保持观察。',
          ['明确提醒阈值以及计量单位', '写明恰好等于阈值时的处理规则'],
          '把这张补货规则卡拆成低于、等于和高于阈值三种情形，并写出各自应看到的结果。'),
        phase('货架试跑', '门店试点员', '货架核验表',
          '把彩纸模拟库存依次调为 4、3、2 包，记录每个数量是否出现提醒。',
          ['分别填入阈值上下的核验记录', '补入库存后检查提醒是否解除'],
          '对照阈值规则检查核验表，列出与预期不一致的记录，以及复测时需要保留的输入。'),
        phase('交接店员', '值班主管', '交班操作单',
          '早班收到补货提醒后补齐彩纸；晚班交接时依据货架编号和复核结果确认关闭。',
          ['值班店员按操作单完成一次演练', '交接单记录货架编号和处理结果'],
          '将补货交接笔记压缩为店员可以逐条打勾的动作，分别标注执行人与复核人。')
      ]
    }
  ];

  const get = id => document.getElementById(id);
  const industry = get('industry');
  const stages = get('stages');
  const checked = new Set();
  let currentCase = 0, currentPhase = 0;
  cases.forEach((entry, index) => industry.add(new Option(entry.industry, String(index))));

  function showPhases() {
    const buttons = cases[currentCase].phases.map((item, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = item.title;
      button.setAttribute('aria-controls', 'phase-title');
      button.addEventListener('click', () => {
        currentPhase = index;
        showDetail();
      });
      return button;
    });
    stages.replaceChildren(...buttons);
    showDetail();
  }

  function showDetail() {
    const entry = cases[currentCase], item = entry.phases[currentPhase];
    [...stages.children].forEach((button, index) =>
      button.setAttribute('aria-pressed', String(index === currentPhase)));
    get('scenario').textContent = entry.scenario;
    get('phase-title').textContent = item.title;
    get('owner').textContent = item.owner;
    get('deliverable').textContent = item.deliverable;
    get('output-example').textContent = item.example;
    get('ai-prompt').textContent = item.prompt;
    const key = index => [currentCase, currentPhase, index].join(':');
    const updateProgress = () => {
      const complete = item.checks.filter((_, i) => checked.has(key(i))).length;
      get('progress').textContent = complete + ' / ' + item.checks.length + ' 项已确认';
    };
    const list = item.checks.map((text, index) => {
      const li = document.createElement('li');
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = checked.has(key(index));
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) checked.add(key(index));
        else checked.delete(key(index));
        updateProgress();
      });
      label.append(checkbox, document.createTextNode(text));
      li.append(label);
      return li;
    });
    get('checklist').replaceChildren(...list);
    updateProgress();
  }

  industry.addEventListener('change', () => {
    currentCase = Number(industry.value);
    currentPhase = 0;
    showPhases();
  });
  industry.value = '0';
  showPhases();
})();
