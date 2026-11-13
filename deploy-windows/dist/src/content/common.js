"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.removeExhibitionContent = removeExhibitionContent;
/**
 * ลบห้อง/ชิ้นงาน/hotspot/ทัวร์/คำแปลของนิทรรศการ (แต่คงแถวนิทรรศการไว้)
 * ไม่แตะผู้ใช้ Superadmin, Knowledge Base, สถิติ และประวัติแชท (แชทที่อ้างห้องเดิมจะถูกตั้งเป็น NULL อัตโนมัติ)
 */
async function removeExhibitionContent(knex, exhibitionId) {
    const roomIds = (await knex('rooms').where({ exhibition_id: exhibitionId }).pluck('id'));
    const exhibitIds = roomIds.length
        ? (await knex('exhibits').whereIn('room_id', roomIds).pluck('id'))
        : [];
    const hotspotIds = exhibitIds.length
        ? (await knex('hotspots').whereIn('exhibit_id', exhibitIds).pluck('id'))
        : [];
    const tourIds = (await knex('tour_routes').where({ exhibition_id: exhibitionId }).pluck('id'));
    const entityIds = [exhibitionId, ...roomIds, ...exhibitIds, ...hotspotIds, ...tourIds];
    for (let i = 0; i < entityIds.length; i += 500) {
        await knex('translations').whereIn('entity_id', entityIds.slice(i, i + 500)).del();
    }
    await knex('tour_routes').where({ exhibition_id: exhibitionId }).del();
    if (exhibitIds.length)
        await knex('hotspots').whereIn('exhibit_id', exhibitIds).del();
    if (roomIds.length)
        await knex('exhibits').whereIn('room_id', roomIds).del();
    await knex('rooms').where({ exhibition_id: exhibitionId }).del();
}
