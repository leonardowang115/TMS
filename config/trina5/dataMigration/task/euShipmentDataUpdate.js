function logmsg(msg) {
    common.getLogger("**********dataMigrationCommon.js**********").info(msg);
}


//更新生成欧洲订单的总部运单标记字段
tasks.euShipmentDataUpdate = function($, taskContext, args){
  logmsg("===============euShipmentDataUpdate==============start===========")
  var selectSql = "select bs.*, tbs.in_order_no as tbs_in_order_no, tbs.eu_order_process as tbs_eu_order_process, tbs.eu_order_stock as tbs_eu_order_stock, tbs.eu_stock_type as tbs_eu_stock_type ,tbs.oversea_order_type as tbs_oversea_order_type from tri_tm_shipment bs left join tri_tm_trina4_shipment tbs on tbs.shipment_no = bs.shipment_no where bs.shipment_no in (select shipment_no from tri_tm_trina4_shipment)";
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
  logmsg("=============selectDatas.length===============" + selectDatas.length)

  for (var i = 0; i < selectDatas.length; i++) {
    selectDatas[i].in_order_no = selectDatas[i].tbs_in_order_no;
    selectDatas[i].eu_order_process = selectDatas[i].tbs_eu_order_process;
    selectDatas[i].eu_order_stock = selectDatas[i].tbs_eu_order_stock;
    selectDatas[i].eu_stock_type = selectDatas[i].tbs_eu_stock_type;
    selectDatas[i].oversea_order_type = selectDatas[i].tbs_oversea_order_type;
  }

  $.queryService.batchUpdate("tm_shipment", selectDatas, "in_order_no", "eu_order_process", "eu_order_stock", "eu_stock_type", "oversea_order_type")
  logmsg("===============euShipmentDataUpdate===============end============")
}
