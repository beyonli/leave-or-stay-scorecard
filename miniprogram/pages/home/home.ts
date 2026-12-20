import { buildEvaluationUrl } from "../../config";

Page({
  data: {
    dimensions: [
      "薪资回报",
      "通勤与生活成本",
      "工作强度与作业量",
      "个人成长与前景",
      "直属领导与团队氛围",
      "情绪价值与工作体验",
      "公司稳定性与保障",
      "工作地点自由度",
      "家庭经济压力与离职容错率"
    ]
  },

  openAssessment() {
    wx.navigateTo({
      url: `/pages/webview/webview?route=weights&url=${encodeURIComponent(buildEvaluationUrl("weights"))}`
    });
  },

  onShareAppMessage() {
    return {
      title: "要不要离职 · 工作量化打分器",
      path: "/pages/home/home"
    };
  }
});
