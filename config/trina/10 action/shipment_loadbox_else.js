function logmsg(msg) {
	common.getLogger("**********shipment_loadbox_else**********").info(msg);
}

//OTM部分回单号数据WMS未传接口，需手工填写，计划任务将这些数据导入进中间表tri_shipment_loadbox_else
tasks.getShipmentloadFromWMS = function ($, taskContext, args) {
  logmsg("====================getShipmentloadFromWMS开始===================")
  var sql1 = "select * from enterprise.order_summary_to_tms@otm_to_wms where loadtime > sysdate - 31";
  var list1 = $.queryService.jdbcTemplate.queryForList(sql1);
  logmsg("============list1===========" + list1);
  for (var i = 0; i < list1.length; i++) {
    var podno = list1[i].podno;
    var sql2 = "select pod.*,ship.shipment_xid from tri_lw_pod pod left join shipment ship on ship.shipment_gid = pod.shipment_gid where not exists (select 1 from tri_shipment_loadbox box1 where box1.podno = pod.pod_no and box1.shipmentid = ship.shipment_xid) and not exists (select 1 from tri_shipment_loadbox_else box2 where box2.podno = pod.pod_no and box2.shipmentid = ship.shipment_xid) and pod.pod_no = '"+ podno +"'";
    logmsg("============sql2===========" + sql2);
    var list2 = $.queryService.jdbcTemplate.queryForList(sql2);
    logmsg("============list2===========" + list2);
    var sql3 = "select pod.*,ship.shipment_xid from tri_lw_pod pod left join shipment ship on ship.shipment_gid = pod.shipment_gid where pod.pod_no = '"+ podno +"'";
    logmsg("============sql3===========" + sql3);
    var list3 = $.queryService.jdbcTemplate.queryForList(sql3);
    logmsg("============list3===========" + list3);
    if (list2.size() <= 0 && list3.size() > 0) {
      var map = common.hashMap();
      map.put("podno",podno);
      map.put("shipmentid",list3[0].shipment_xid);
      map.put("bl",list1[i].bl);
      map.put("lotno",list1[i].lotno);
      map.put("pi",list1[i].pi);
      map.put("type",list1[i].type);
      map.put("power",list1[i].power);
      map.put("qty",list1[i].qty);
      map.put("partno",list1[i].partno);
      map.put("totalvol",list1[i].totalvol);
      map.put("warehouse",list1[i].warehouse);
      map.put("containerno",list1[i].containerno);
      map.put("sealno",list1[i].sealno);
      map.put("tareweight",list1[i].tareweight);
      map.put("truckno",list1[i].truckno);
      map.put("loadtime",list1[i].loadtime);
      map.put("leavetime",list1[i].leavetime);
      map.put("pkgs",list1[i].pkgs);
      map.put("gw",list1[i].gw);
      map.put("mea",list1[i].mea);
      map.put("remark",list1[i].remark);
      map.put("destlocation",list1[i].destlocation);
      map.put("parcel_zone",list1[i].parcel_zone);
      map.put("clearing_company",list1[i].clearing_company);
      map.put("clearing_company_erpid",list1[i].clearing_company_erpid);
      map.put("clearing_company_name",list1[i].clearing_company_name);
      map.put("so",list1[i].so);
      map.put("so_line",list1[i].so_line);
      map.put("bill_type",list1[i].bill_type);
      map.put("creat_team",list1[i].creat_team);
      map.put("create_user",list1[i].create_user);
      map.put("c_company",list1[i].c_company);
      logmsg("============map===========" + map);
      $.queryService.insert("shipment_loadbox_else",map)
    }
  }
}
