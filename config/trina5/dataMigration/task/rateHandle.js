function logmsg(msg) {
  common.getLogger("**********cmbuRateDataHandle.js**********").info(msg);
}

tasks.ratePriceSysnHead = function($, taskContext, args){
  logmsg("===============ratePriceSysnHead==============start===========")
  var price_stowage_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '配载' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//配载
  var price_by_pallet_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '按托' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//按托
  var price_gl_pallet_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '公路按托' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//公路按托
  var price_gt_pallet_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '公铁按托' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//公铁按托
  var price_gs_pallet_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '公水按托' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//公水按托
  var price_4m2_flat_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '4M2平板' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//4M2平板
  var price_6m8_flat_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '6M8平板' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//6M8平板
  var price_9m6_flat_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '9M6平板' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//9M6平板
  var price_13m_flat_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '13M平板' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//13M平板
  var price_13m75_flat_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '13M75平板' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//13M75平板
  var price_17m5_flat_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '17M5平板' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//17M5平板
  var price_4m2_box_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '4M2厢车' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//4M2厢车
  var price_6m8_box_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '6M8厢车' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//6M8厢车
  var price_9m6_box_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '9M6厢车' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//9M6厢车
  var price_13m_box_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '13M厢车' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//13M厢车
  var price_16m5_box_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '16M5厢车' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//16M5厢车
  var price_17m5_box_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '17M5厢车' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//17M5厢车
  var price_6m8_wing_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '6M8飞翼' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//6M8飞翼
  var price_9m6_wing_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '9M6飞翼' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//9M6飞翼
  var price_13m_wing_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '13M飞翼' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//13M飞翼
  var price_16m5_wing_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '16M5飞翼' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//16M5飞翼
  var price_17m5_wing_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '17M5飞翼' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//17M5飞翼
  var price_4m2_danger_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '4M2危化品车' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//4M2危化品车
  var price_6m8_danger_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '6M8危化品车' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//6M8危化品车
  var price_6m8_ct_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '6M8恒温车' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//6M8恒温车
  var price_9m6_ct_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单车运费' and line.equipment = '9M6恒温车' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//9M6恒温车
  var price_20gp_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = '20GP' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//20GP-20通用箱
  var price_20dc_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = '20DC' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//20DC-20dc箱
  var price_20rf_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = '20RF' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//20RF-20冷藏箱
  var price_20ot_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = '20OT' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//20OT-20OT箱
  var price_20fr_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = '20FR' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//20FR-20FR箱
  var price_40gp_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = '40GP' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//40GP-40通用箱
  var price_40dc_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = '40DC' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//40DC-40dc箱
  var price_40hc_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = '40HC' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//40HC-40大型箱
  var price_40hq_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = '40HQ' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//40HQ-40大型箱
  var price_40rf_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = '40RF' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//40RF-40重冷藏箱
  var price_40rh_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = '40RH' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//40RH-40RH箱
  var price_40ot_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = '40OT' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//40OT-40OT箱
  var price_40fr_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = '40FR' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//40FR-40FR箱
  var price_45gp_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = '45GP' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//45GP-45通用箱
  var price_45hc_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = '45HC' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//45HC-45大型箱
  var price_45rf_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = '45RF' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//45RF-45重冷藏箱
  var price_45rh_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = '45RH' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//45RH-45RH箱
  var price_lcl_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = 'LCL' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//LCL-拼柜
  var price_air_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = 'AIR' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//AIR-空运
  var price_large_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '内陆运费' and line.equipment = '框架箱' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//框架箱-大型箱
  var price_customs_charges_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '报关费' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//报关费-按票
  var price_thc_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = 'THC' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//THC-按柜
  var price_booking_fees_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '订舱费' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//订舱费-按柜
  var price_doc_fees_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '文件费' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//文件费-按票
  var price_seal_fees_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '封志' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//封志-按柜
  var price_vgm_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = 'VGM' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//VGM-按柜
  var price_manifest_fees_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '舱单费' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//舱单费-按票
  var price_security_fees_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '安保费' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//安保费-按柜
  var price_port_charges_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '港杂费' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//港杂费
  var price_slotting_fees_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '进场费' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//进场费
  var price_per_container_fees_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单柜费用' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//单柜费用
  var price_per_vote_fees_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '单票费用' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//单票费用
  var price_port_construction_fee_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '港建费' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//港建费
  var price_station_fees_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '场站费' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//场站费
  var price_equip_management_fee_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '设备管理费' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//设备管理费
  var price_data_transmission_fee_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '数据传输费' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//数据传输费
  var price_sea_container_fees_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '海运费单价' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//海运费单价
  var price_sea_vote_fees_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '海运单票费用' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//海运单票费用
  var price_air_unit_price_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '空运费' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//空运费
  var price_air_single_vote_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '空运单票费用' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//空运单票费用
  var price_land_unit_price_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '国际陆运单柜费用' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//国际陆运单柜费用
  var price_land_single_vote_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '国际陆运单票费用' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//国际陆运单票费用
  var price_rail_unit_price_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '国际铁路单柜费用' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//国际铁路单柜费用
  var price_rail_single_vote_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '国际铁路单票费用' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//国际铁路单票费用
  var price_operation_fees_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '操作费' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//操作费
  var price_dest_per_container_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '目的港单柜费用' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//目的港单柜费用
  var price_dest_per_bl_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '目的港单票费用' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//目的港单票费用
  var price_dest_trailer_fees_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '目的港拖车单价' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//目的港拖车单价
  var price_dest_trailer_per_sql = "select line.price, rate.* from tri_tm_basic_line_rate line left join tri_tm_basic_rate rate on line.basic_rate_id = rate.id where line.cost_type = '目的港拖车单票' and line.data_source = 'TMS4' and rate.expiration_date > sysdate - 180";//目的港拖车单票


  common.ratePriceSysnHeadByOne($, price_stowage_sql, "stowage");//配载
  common.ratePriceSysnHeadByOne($, price_by_pallet_sql, "by_pallet");//按托
  common.ratePriceSysnHeadByOne($, price_gl_pallet_sql, "gl_pallet");//公路按托
  common.ratePriceSysnHeadByOne($, price_gt_pallet_sql, "gt_pallet");//公铁按托
  common.ratePriceSysnHeadByOne($, price_gs_pallet_sql, "gs_pallet");//公水按托
  common.ratePriceSysnHeadByOne($, price_4m2_flat_sql, "4m2_flat");//4M2平板
  common.ratePriceSysnHeadByOne($, price_6m8_flat_sql, "6m8_flat");//6M8平板
  common.ratePriceSysnHeadByOne($, price_9m6_flat_sql, "9m6_flat");//9M6平板
  common.ratePriceSysnHeadByOne($, price_13m_flat_sql, "13m_flat");//13M平板
  common.ratePriceSysnHeadByOne($, price_13m75_flat_sql, "13m75_flat");//13M75平板
  common.ratePriceSysnHeadByOne($, price_17m5_flat_sql, "17m5_flat");//17M5平板
  common.ratePriceSysnHeadByOne($, price_4m2_box_sql, "4m2_box");//4M2厢车
  common.ratePriceSysnHeadByOne($, price_6m8_box_sql, "6m8_box");//6M8厢车
  common.ratePriceSysnHeadByOne($, price_9m6_box_sql, "9m6_box");//9M6厢车
  common.ratePriceSysnHeadByOne($, price_13m_box_sql, "13m_box");//13M厢车
  common.ratePriceSysnHeadByOne($, price_16m5_box_sql, "16m5_box");//16M5厢车
  common.ratePriceSysnHeadByOne($, price_17m5_box_sql, "17m5_box");//17M5厢车
  common.ratePriceSysnHeadByOne($, price_6m8_wing_sql, "6m8_wing");//6M8飞翼
  common.ratePriceSysnHeadByOne($, price_9m6_wing_sql, "9m6_wing");//9M6飞翼
  common.ratePriceSysnHeadByOne($, price_13m_wing_sql, "13m_wing");//13M飞翼
  common.ratePriceSysnHeadByOne($, price_16m5_wing_sql, "16m5_wing");//16M5飞翼
  common.ratePriceSysnHeadByOne($, price_17m5_wing_sql, "17m5_wing");//17M5飞翼
  common.ratePriceSysnHeadByOne($, price_4m2_danger_sql, "4m2_danger");//4M2危化品车
  common.ratePriceSysnHeadByOne($, price_6m8_danger_sql, "6m8_danger");//6M8危化品车
  common.ratePriceSysnHeadByOne($, price_6m8_ct_sql, "6m8_ct");//6M8恒温车
  common.ratePriceSysnHeadByOne($, price_9m6_ct_sql, "9m6_ct");//9M6恒温车
  common.ratePriceSysnHeadByOne($, price_20gp_sql, "20gp");//20GP-20通用箱
  common.ratePriceSysnHeadByOne($, price_20dc_sql, "20dc");//20DC-20dc箱
  common.ratePriceSysnHeadByOne($, price_20rf_sql, "20rf");//20RF-20冷藏箱
  common.ratePriceSysnHeadByOne($, price_20ot_sql, "20ot");//20OT-20OT箱
  common.ratePriceSysnHeadByOne($, price_20fr_sql, "20fr");//20FR-20FR箱
  common.ratePriceSysnHeadByOne($, price_40gp_sql, "40gp");//40GP-40通用箱
  common.ratePriceSysnHeadByOne($, price_40dc_sql, "40dc");//40DC-40dc箱
  common.ratePriceSysnHeadByOne($, price_40hc_sql, "40hc");//40HC-40大型箱
  common.ratePriceSysnHeadByOne($, price_40hq_sql, "40hq");//40HQ-40大型箱
  common.ratePriceSysnHeadByOne($, price_40rf_sql, "40rf");//40RF-40重冷藏箱
  common.ratePriceSysnHeadByOne($, price_40rh_sql, "40rh");//40RH-40RH箱
  common.ratePriceSysnHeadByOne($, price_40ot_sql, "40ot");//40OT-40OT箱
  common.ratePriceSysnHeadByOne($, price_40fr_sql, "40fr");//40FR-40FR箱
  common.ratePriceSysnHeadByOne($, price_45gp_sql, "45gp");//45GP-45通用箱
  common.ratePriceSysnHeadByOne($, price_45hc_sql, "45hc");//45HC-45大型箱
  common.ratePriceSysnHeadByOne($, price_45rf_sql, "45rf");//45RF-45重冷藏箱
  common.ratePriceSysnHeadByOne($, price_45rh_sql, "45rh");//45RH-45RH箱
  common.ratePriceSysnHeadByOne($, price_lcl_sql, "lcl");//LCL-拼柜
  common.ratePriceSysnHeadByOne($, price_air_sql, "air");//AIR-空运
  common.ratePriceSysnHeadByOne($, price_large_sql, "large");//框架箱-大型箱
  common.ratePriceSysnHeadByOne($, price_customs_charges_sql, "customs_charges");//报关费-按票
  common.ratePriceSysnHeadByOne($, price_thc_sql, "thc");//THC-按柜
  common.ratePriceSysnHeadByOne($, price_booking_fees_sql, "booking_fees");//订舱费-按柜
  common.ratePriceSysnHeadByOne($, price_doc_fees_sql, "doc_fees");//文件费-按票
  common.ratePriceSysnHeadByOne($, price_seal_fees_sql, "seal_fees");//封志-按柜
  common.ratePriceSysnHeadByOne($, price_vgm_sql, "vgm");//VGM-按柜
  common.ratePriceSysnHeadByOne($, price_manifest_fees_sql, "manifest_fees");//舱单费-按票
  common.ratePriceSysnHeadByOne($, price_security_fees_sql, "security_fees");//安保费-按柜
  common.ratePriceSysnHeadByOne($, price_port_charges_sql, "port_charges");//港杂费
  common.ratePriceSysnHeadByOne($, price_slotting_fees_sql, "slotting_fees");//进场费
  common.ratePriceSysnHeadByOne($, price_per_container_fees_sql, "per_container_fees");//单柜费用
  common.ratePriceSysnHeadByOne($, price_per_vote_fees_sql, "per_vote_fees");//单票费用
  common.ratePriceSysnHeadByOne($, price_port_construction_fee_sql, "port_construction_fee");//港建费
  common.ratePriceSysnHeadByOne($, price_station_fees_sql, "station_fees");//场站费
  common.ratePriceSysnHeadByOne($, price_equip_management_fee_sql, "equip_management_fee");//设备管理费
  common.ratePriceSysnHeadByOne($, price_data_transmission_fee_sql, "data_transmission_fee");//数据传输费
  common.ratePriceSysnHeadByOne($, price_sea_container_fees_sql, "sea_container_fees");//海运费单价
  common.ratePriceSysnHeadByOne($, price_sea_vote_fees_sql, "sea_vote_fees");//海运单票费用
  common.ratePriceSysnHeadByOne($, price_air_unit_price_sql, "air_unit_price");//空运费
  common.ratePriceSysnHeadByOne($, price_air_single_vote_sql, "air_single_vote");//空运单票费用
  common.ratePriceSysnHeadByOne($, price_land_unit_price_sql, "land_unit_price");//国际陆运单柜费用
  common.ratePriceSysnHeadByOne($, price_land_single_vote_sql, "land_single_vote");//国际陆运单票费用
  common.ratePriceSysnHeadByOne($, price_rail_unit_price_sql, "rail_unit_price");//国际铁路单柜费用
  common.ratePriceSysnHeadByOne($, price_rail_single_vote_sql, "rail_single_vote");//国际铁路单票费用
  common.ratePriceSysnHeadByOne($, price_operation_fees_sql, "operation_fees");//操作费
  common.ratePriceSysnHeadByOne($, price_dest_per_container_sql, "dest_per_container");//目的港单柜费用
  common.ratePriceSysnHeadByOne($, price_dest_per_bl_sql, "dest_per_bl");//目的港单票费用
  common.ratePriceSysnHeadByOne($, price_dest_trailer_fees_sql, "dest_trailer_fees");//目的港拖车单价
  common.ratePriceSysnHeadByOne($, price_dest_trailer_per_sql, "dest_trailer_per");//目的港拖车单票
  logmsg("===============ratePriceSysnHead===============end============")
}

common.ratePriceSysnHeadByOne = function($, sql, columnName){
  logmsg("===============sql=================" + sql)
  var list = $.queryService.jdbcTemplate.queryForList(sql)
  for (var i = 0; i < list.length; i++) {
    list[i].put(columnName, list[i].price)
  }
  $.queryService.batchUpdate("tm_basic_rate", list, columnName);
}
