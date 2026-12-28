// Public, fictional exhibition workshop. The shared state and event engine live entirely in the visitor's browser.
export function createSeedState() {
  const id = (prefix, n) => prefix + String(n).padStart(2,'0');
  const people = [
    ['岚青',1,'空间设计师'],['白榆',2,'导览设计师'],['泉音',3,'声音设计师'],
    ['野禾',4,'展陈制作人'],['初砚',5,'印制设计师'],['乔木',6,'活动策划'],
    ['木棉',7,'展务统筹'],['青栎',2,'图形设计师'],['阿笙',3,'采样编辑'],['豆灯',5,'印刷打样师'],
  ].map(([name,team,title],i)=>({id:id('U',i+1),name,teamId:id('TM',team),title}));
  const teams = [['空间工作室',46,95],['图形导览组',42,105],['听觉工作室',36,115],['展陈制作组',32,110],
    ['纸品印制组',38,85],['活动策划组',34,90],['展务协调组',30,100]]
    .map(([name,weeklyCapacity,hourlyRate],i)=>({id:id('TM',i+1),name,lead:people[i].name,weeklyCapacity,hourlyRate}));
  const vendors = [{id:'V01',name:'折线手作社',contact:'柚白'},{id:'V02',name:'砂岸布景社',contact:'阿屿'}];
  const goals = [['丰富场馆导览',280000,[1,2]],['共创可体验的展品',194000,[3,5]],['拓展社区巡展',242000,[4,6]]]
    .map(([name,target,items],i)=>({id:id('G',i+1),name,target,unit:'元',owner:['策展小组','创作小组','巡展小组'][i],projectIds:items.map(n=>id('P',n))}));
  const projects = [
    ['纸舟展台','FOLD','立项计划','P1',1,88000,124000,0,0,'2026-12-14','2027-01-30',[1]],
    ['星图导览','ATLAS','执行交付','P0',1,116000,156000,21600,23900,'2026-11-02','2027-01-16',[1]],
    ['回声工坊','ECHO','执行交付','P1',2,78400,112000,13800,11800,'2026-11-02','2027-01-16',[]],
    ['风铃剧场','CHIME','执行交付','P0',3,81000,137000,18900,57800,'2026-11-02','2027-01-16',[2]],
    ['墨泉字集','GLYPH','执行交付','P1',2,52600,82000,9200,11450,'2026-11-02','2027-01-16',[1]],
    ['拾光夜集','LANTERN','验收发布','P1',3,64300,105000,42800,18300,'2026-11-02','2026-12-22',[2]],
  ].map(([name,code,stage,priority,goal,budget,plannedBenefit,realizedBenefit,nonLaborCost,start,due,vendorNums],i)=>({
    id:id('P',i+1),code,name,shortName:name,stage,priority,goalId:id('G',goal),manager:people[i].name,teamId:teams[i].id,
    budget,plannedBenefit,realizedBenefit,nonLaborCost,start,due,vendorIds:vendorNums.map(n=>id('V',n))
  }));
  // A task specifies its owner, planned work, progress, prerequisites, and (if shared) a partner.
  const definitions = [
    [['圈定展区与人流',7,22,0,[]],['试折承重纸材',10,36,0,[],1],['评审折叠结构',1,28,0,[1,2]],['制作展陈样机',1,58,0,[3]],['绘制折叠指引',8,40,0,[3]],['完成布展走查',4,34,0,[4,5]]],
    [['核对展厅导览点',2,32,100,[]],['编排星图路线',8,94,57,[1]],['校对星位灯片',2,84,72,[1],1],['绘制无障碍路径',1,46,52,[1]],['试走夜场路线',6,50,18,[1]],['定稿方向标记',8,28,0,[2,3,5],1]],
    [['收集环境底噪',3,26,100,[]],['剪辑潮汐声景',9,76,63,[1]],['拼接回声样带',3,60,84,[1]],['录制引导旁白',9,56,35,[1]],['排练互动环节',6,36,0,[2,3,4]],['封存多轨母带',3,22,0,[5]]],
    [['标出挂铃位置',4,24,100,[]],['核定风道间距',1,44,100,[1]],['调试风铃支架',4,76,54,[2],2],['编写换景提示',7,42,47,[2]],['排练现场走位',6,36,24,[2],2],['交接巡演布景',4,32,0,[3,4,5],2]],
    [['整理字形草案',5,38,100,[]],['拼排样张版心',5,60,70,[1]],['套印双色字样',10,46,78,[1],1],['校准纸面色差',10,34,62,[1]],['试装活页样册',5,36,0,[2,3,4]],['归档字模编号',7,22,0,[5]]],
    [['约定摊位分区',6,28,100,[]],['搭设灯带边界',4,42,100,[1],2],['走查夜间动线',6,30,100,[2],2],['整理摊主须知',7,26,100,[2],2],['记录观众留言',6,35,38,[1]],['回收巡展物料',4,28,0,[5]]],
  ];
  const slots=[
    [['12-14','12-17'],['12-14','12-18'],['12-19','12-23'],['12-24','01-16'],['12-24','01-16'],['01-18','01-30']],
    [['11-02','11-12'],['11-13','12-18'],['11-13','12-04'],['11-16','12-22'],['12-02','01-04'],['01-05','01-16']],
    [['11-02','11-12'],['11-13','12-15'],['11-13','12-12'],['11-16','12-16'],['12-18','01-05'],['01-06','01-16']],
    [['11-02','11-09'],['11-10','11-17'],['11-18','12-05'],['11-18','12-19'],['12-02','12-22'],['12-23','01-16']],
    [['11-02','11-13'],['11-14','12-16'],['11-16','12-11'],['11-17','12-15'],['12-18','01-07'],['01-08','01-16']],
    [['11-02','11-09'],['11-10','11-20'],['11-21','12-01'],['11-24','12-06'],['12-03','12-17'],['12-18','12-22']],
  ];
  const day = md => (md.startsWith('01')?'2027-':'2026-') + md;
  const key = (kind, pi, n) => id(kind,pi)+String(n).padStart(2,'0');
  const blockers={T0203:'等候协作方补送校色片',T0403:'样架固定片尚未送达'};
  // The exhibit instructions reuse the print project's typesetting. Star-map walk tests
  // build on the partner's night-route inspection from a different project.
  const sharedInputs={T0105:['T0502'],T0205:['T0603']};
  const tasks=definitions.flatMap((items,i)=>items.map(([name,owner,plannedHours,progress,prereqs,vendor],j)=>{
    const taskId=key('T',i+1,j+1), [start,due]=slots[i][j].map(day),person=people[owner-1];
    return {id:taskId,projectId:projects[i].id,wbs:['1.1','2.1','2.2','2.3','3.1','3.2'][j],name,
      assigneeId:person.id,teamId:person.teamId,start,due,progress,plannedHours,
      actualHours:Math.round(plannedHours*progress/100*(.91+((i+j)%5)*.055)),
      dependencies:[...prereqs.map(n=>key('T',i+1,n)),...(sharedInputs[taskId]||[])],
      vendorId:vendor?id('V',vendor):null,external:!!vendor,blocked:!!blockers[taskId],blocker:blockers[taskId]||'',
      ...(progress===100?{completedAt:due+'T16:30:00+08:00'}:{})};
  }));
  const packages = [
    [['展台空间草模',[1,3],'draft'],['纸材试折样本',[2],'draft',1]],
    [['导览点位清册',[1],'accepted'],['星位灯片校样',[3],'draft',1],['夜游路线图册',[2,4,5],'draft']],
    [['环境声采样集',[1],'accepted'],['沉浸声景试听带',[2,3,4],'draft']],
    [['风铃布置底图',[1,2],'accepted'],['剧场试演交接单',[3,5],'draft',2]],
    [['字形小样目录',[1],'accepted'],['双色套印签样',[3],'draft',1],['墨泉活页试样',[2,4,5],'draft']],
    [['灯带巡检单',[2,3],'accepted',2],['夜集摊主指南',[4],'submitted',2],['巡展物资归还单',[6],'draft']],
  ];
  const deliverables=packages.flatMap((items,i)=>items.map(([name,refs,status,vendor],j)=>{
    const linked=refs.map(n=>tasks[i*6+n-1]);
    return {id:key('D',i+1,j+1),projectId:projects[i].id,name,taskIds:linked.map(t=>t.id),due:linked.map(t=>t.due).sort().at(-1),
      status,ownerId:linked[0].assigneeId,vendorId:vendor?id('V',vendor):null,external:!!vendor};
  }));
  const risks=[
    [2,3,'灯片色温复核可能错过试走','high',4],[4,3,'支架到货可能推迟走位','high',3],[4,0,'巡演搭建余款偏紧','medium',0],
    [3,4,'同期录音排班相撞','medium',2],[5,2,'纸张纹理影响套印精度','medium',1],[1,2,'候选纸材耐折性待验证','low',0],
    [6,3,'摊位指引遮挡现已消除','low',0],
  ].map(([pi,n,title,severity,impactDays],i)=>({id:id('R',i+1),projectId:id('P',pi),taskId:n?key('T',pi,n):null,
    ownerId:n?tasks[(pi-1)*6+n-1].assigneeId:'U07',title,severity,impactDays,status:i===6?'resolved':'open'}));
  const events=[
    {id:'E0003',at:'2026-12-08T10:16:00+08:00',type:'task.block',title:'风铃样架待补固定片',detail:'展陈制作组已联系协作方，关联风险 R02。',projectId:'P04',taskId:'T0403',actor:'野禾'},
    {id:'E0002',at:'2026-12-08T09:48:00+08:00',type:'deliverable.submit',title:'夜集摊主指南已提交',detail:'指南排版已复核，请项目经理确认验收。',projectId:'P06',taskId:'T0604',deliverableId:'D0602',actor:'木棉'},
    {id:'E0001',at:'2026-12-07T16:25:00+08:00',type:'benefit.realize',title:'星图导览体验收入已核验',detail:'累计已核验 21,600 元，仅用于本次虚构展览演示。',projectId:'P02',taskId:null,actor:'导览小组'},
  ];
  return {version:1,now:'2026-12-08T10:30:00+08:00',teams,people,vendors,goals,projects,tasks,deliverables,risks,events,simulationIndex:0};
}
