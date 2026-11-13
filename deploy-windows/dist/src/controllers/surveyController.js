"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.clearResponses = exports.downloadReport = exports.getSummary = exports.saveSurvey = exports.getSurvey = exports.submit = exports.publicSurvey = void 0;
const response_1 = require("../utils/response");
const survey = __importStar(require("../services/surveyService"));
const surveyReportService_1 = require("../services/surveyReportService");
// ---------- สาธารณะ ----------
/** นิยามแบบสอบถามที่ผู้ชมเห็น (ปิดอยู่ = enabled:false และไม่ส่งคำถาม) */
const publicSurvey = async (_req, res) => {
    const { survey: s } = await survey.getSurvey();
    if (!s.enabled)
        return (0, response_1.ok)(res, { enabled: false });
    return (0, response_1.ok)(res, s);
};
exports.publicSurvey = publicSurvey;
/** ผู้ชมส่งคำตอบ (ไม่ระบุตัวตน) */
const submit = async (req, res) => {
    try {
        await survey.submitResponse(req.body?.answers, typeof req.body?.lang === 'string' ? req.body.lang : undefined);
    }
    catch (err) {
        if (err instanceof survey.SurveyError)
            return (0, response_1.fail)(res, err.code === 'CLOSED' ? 403 : 400, err.code, err.message);
        throw err;
    }
    return (0, response_1.ok)(res, { saved: true }, undefined, 201);
};
exports.submit = submit;
// ---------- Admin ----------
const getSurvey = async (_req, res) => {
    const r = await survey.getSurvey();
    return (0, response_1.ok)(res, { content: r.survey, custom: r.custom });
};
exports.getSurvey = getSurvey;
const saveSurvey = async (req, res) => {
    if (req.body && req.body.reset === true) {
        await survey.saveSurvey(null);
        const r = await survey.getSurvey();
        return (0, response_1.ok)(res, { content: r.survey, custom: r.custom });
    }
    const parsed = survey.surveySchema.safeParse(req.body?.content);
    if (!parsed.success) {
        const issue = parsed.error.issues[0];
        throw (0, response_1.BadRequest)(`${issue?.path?.join('.') ?? ''} ${issue?.message ?? 'ข้อมูลไม่ถูกต้อง'}`.trim());
    }
    await survey.saveSurvey(parsed.data);
    const r = await survey.getSurvey();
    return (0, response_1.ok)(res, { content: r.survey, custom: r.custom });
};
exports.saveSurvey = saveSurvey;
const getSummary = async (req, res) => {
    const range = survey.parseRange(req.query);
    const { summary } = await survey.summarize(range, 100);
    return (0, response_1.ok)(res, summary);
};
exports.getSummary = getSummary;
const downloadReport = async (req, res) => {
    const range = survey.parseRange(req.query);
    const lang = req.query.lang === 'en' ? 'en' : 'th';
    const pdf = await (0, surveyReportService_1.buildSurveyReport)(range, lang);
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="survey-report-${stamp}.pdf"`);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(pdf);
};
exports.downloadReport = downloadReport;
const clearResponses = async (req, res) => {
    // กันกดพลาด: ต้องส่ง confirm = "DELETE" มาพร้อมคำขอ
    if (req.body?.confirm !== 'DELETE')
        throw (0, response_1.BadRequest)('ต้องยืนยันก่อนลบข้อมูล');
    const deleted = await survey.clearResponses();
    return (0, response_1.ok)(res, { deleted });
};
exports.clearResponses = clearResponses;
//# sourceMappingURL=surveyController.js.map