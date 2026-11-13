import type { Knex } from 'knex';

/**
 * ลบห้อง/ชิ้นงาน/hotspot/ทัวร์/คำแปลของนิทรรศการ (แต่คงแถวนิทรรศการไว้)
 * ไม่แตะผู้ใช้ Superadmin, Knowledge Base, สถิติ และประวัติแชท (แชทที่อ้างห้องเดิมจะถูกตั้งเป็น NULL อัตโนมัติ)
 */
export async function removeExhibitionContent(knex: Knex, exhibitionId: string): Promise<void> {
  const roomIds: string[] = (await knex('rooms').where({ exhibition_id: exhibitionId }).pluck('id')) as string[];
  const exhibitIds: string[] = roomIds.length
    ? ((await knex('exhibits').whereIn('room_id', roomIds).pluck('id')) as string[])
    : [];
  const hotspotIds: string[] = exhibitIds.length
    ? ((await knex('hotspots').whereIn('exhibit_id', exhibitIds).pluck('id')) as string[])
    : [];
  const tourIds: string[] = (await knex('tour_routes').where({ exhibition_id: exhibitionId }).pluck('id')) as string[];

  const entityIds = [exhibitionId, ...roomIds, ...exhibitIds, ...hotspotIds, ...tourIds];
  for (let i = 0; i < entityIds.length; i += 500) {
    await knex('translations').whereIn('entity_id', entityIds.slice(i, i + 500)).del();
  }
  await knex('tour_routes').where({ exhibition_id: exhibitionId }).del();
  if (exhibitIds.length) await knex('hotspots').whereIn('exhibit_id', exhibitIds).del();
  if (roomIds.length) await knex('exhibits').whereIn('room_id', roomIds).del();
  await knex('rooms').where({ exhibition_id: exhibitionId }).del();
}
