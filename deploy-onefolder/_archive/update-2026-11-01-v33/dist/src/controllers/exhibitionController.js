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
exports.search = exports.getTourStep = exports.getTour = exports.listTours = exports.getHotspot = exports.getExhibitHotspots = exports.getExhibit = exports.getRoomExhibits = exports.getRoom = exports.getExhibitionExhibits = exports.getExhibitionHotspots = exports.getExhibition = exports.listExhibitions = void 0;
const svc = __importStar(require("../services/exhibitionService"));
const response_1 = require("../utils/response");
const listExhibitions = async (req, res) => (0, response_1.ok)(res, await svc.listExhibitions(req.language));
exports.listExhibitions = listExhibitions;
const getExhibition = async (req, res) => (0, response_1.ok)(res, await svc.getExhibition(req.params.id, req.language));
exports.getExhibition = getExhibition;
const getExhibitionHotspots = async (req, res) => (0, response_1.ok)(res, await svc.listExhibitionHotspots(req.params.id, req.language));
exports.getExhibitionHotspots = getExhibitionHotspots;
const getExhibitionExhibits = async (req, res) => (0, response_1.ok)(res, await svc.listExhibitionExhibits(req.params.id, req.language));
exports.getExhibitionExhibits = getExhibitionExhibits;
const getRoom = async (req, res) => (0, response_1.ok)(res, await svc.getRoom(req.params.id, req.language));
exports.getRoom = getRoom;
const getRoomExhibits = async (req, res) => (0, response_1.ok)(res, await svc.listRoomExhibits(req.params.id, req.language));
exports.getRoomExhibits = getRoomExhibits;
const getExhibit = async (req, res) => (0, response_1.ok)(res, await svc.getExhibit(req.params.id, req.language));
exports.getExhibit = getExhibit;
const getExhibitHotspots = async (req, res) => (0, response_1.ok)(res, await svc.listExhibitHotspots(req.params.id, req.language));
exports.getExhibitHotspots = getExhibitHotspots;
const getHotspot = async (req, res) => (0, response_1.ok)(res, await svc.getHotspot(req.params.id, req.language));
exports.getHotspot = getHotspot;
const listTours = async (req, res) => (0, response_1.ok)(res, await svc.listTours(req.query.exhibition_id, req.language));
exports.listTours = listTours;
const getTour = async (req, res) => (0, response_1.ok)(res, await svc.getTour(req.params.id, req.language));
exports.getTour = getTour;
const getTourStep = async (req, res) => {
    const tour = await svc.getTour(req.params.id, req.language);
    const current = Number(req.query.step ?? 0);
    const next = tour.steps.find((s) => s.step > current);
    return (0, response_1.ok)(res, {
        tour_id: tour.id,
        current_step: current,
        next_step: next ?? null,
        is_last: !next,
        total_steps: tour.steps.length,
    });
};
exports.getTourStep = getTourStep;
const search = async (req, res) => {
    const q = req.query.q?.trim();
    if (!q || q.length < 2)
        throw (0, response_1.BadRequest)('Query parameter "q" must be at least 2 characters');
    return (0, response_1.ok)(res, await svc.searchExhibits(q, req.language));
};
exports.search = search;
//# sourceMappingURL=exhibitionController.js.map