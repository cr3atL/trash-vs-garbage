export const template = `
  <canvas id="field-surface" width="1920" height="900" aria-label="战场"></canvas>
  <div class="field-wire">
    <b>第 <span data-round>1</span> 轮</b>
    <div><span data-ticker></span></div>
  </div>
  <button type="button" data-widget="red">
    <span class="field-team" lang="en">TRASH · CoreSwap</span>
    <span class="field-wins"><span data-score="red">0</span> 胜</span>
    <span class="field-life"><span data-hp="red">1000</span> HP</span>
    <span class="field-meter" aria-hidden="true"><span data-fill="red"></span></span>
  </button>
  <button type="button" data-widget="blue">
    <span class="field-team" lang="en">GARBAGE · Horizon</span>
    <span class="field-wins"><span data-score="blue">0</span> 胜</span>
    <span class="field-life"><span data-hp="blue">1000</span> HP</span>
    <span class="field-meter" aria-hidden="true"><span data-fill="blue"></span></span>
  </button>
  <button type="button" data-widget="task" aria-haspopup="dialog">
    <span data-mission>任务</span>
  </button>
  <div data-toast role="status" hidden></div>
  <div data-hint role="status" hidden></div>
  <div data-chat role="log" aria-label="聊天"></div>

  <button type="button" data-do="file" aria-keyshortcuts="F">发射文件</button>
  <button type="button" data-do="home">全局视角</button>
  <button type="button" data-do="help" aria-haspopup="dialog">操作</button>
  <button type="button" data-do="album" aria-haspopup="dialog">图鉴</button>
  <button type="button" data-do="reports" aria-haspopup="dialog">战报</button>
  <button type="button" data-widget="service" aria-haspopup="dialog"><span>在线客服</span></button>
  <button type="button" data-widget="pause" aria-keyshortcuts="Space" aria-haspopup="dialog">暂停</button>
  <button type="button" data-widget="settings" aria-haspopup="dialog">设置</button>

  <div data-panel role="dialog" aria-modal="true" aria-labelledby="field-caption" hidden>
    <h2 data-caption id="field-caption"></h2>
    <button type="button" data-do="close" aria-label="关闭">×</button>
    <div data-content tabindex="0"></div>
  </div>
`;
