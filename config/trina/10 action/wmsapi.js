function logmsg(msg) {
    common.getLogger("wmsapi.js").info(msg);
}
actions.wmstms_action = function($, namespace, request, respones) {
    logmsg("====wwww==开始===")
    var rows = request.body.selectedRows
    logmsg("===rows===" + rows.length)
    if (rows.length <= 0) {
      throw '无请求数据，请检查'
    }
    logmsg("====rows[0]===" + rows[0])
    //1、插入到shipment_loadbox
    var message=''
    var update_list=common.arrayList()
    // 2023-08-24 海外POD改造，将数据按podno、lotno、soLine汇总
    var overSeaGroupMap = common.hashMap();
    var inlandInsertAllDataList = common.arrayList();
    for (var i = 0; i < request.body.selectedRows.length; i++) {
        var bill_type = request.body.selectedRows[i].header.bill_type;
        var shipment_xid = request.body.selectedRows[i].header.shipmentid;
        var shipmentid = "";
        var putawayzone = request.body.selectedRows[i].header.warehouse_type;
        var warehouse_s = request.body.selectedRows[i].header.warehouse;
        logmsg("====bill_type==" + bill_type + "===")
        var update_flag=true
        try {
            if (bill_type == 'OTM') {
                var lotNo = request.body.selectedRows[i].header.lotno;
                var wmsno = request.body.selectedRows[i].header.podno;
                var reservation_number = request.body.selectedRows[i].header.reservation_number;
                logmsg("====reservation_number===" + reservation_number)

                // 增加国内全量出库数据记录，先删除数据，构造批量插表数据
                $.queryService.delete("shipment_loadbox_otm").eq("podno",wmsno).execute();
                var lotNo_num = $.queryService.select("shipment_loadbox").eq("lotno", lotNo).eq("podno", wmsno).eq("reservation_number",reservation_number).findAll()
                if (lotNo_num.size() == 0) {
                    // if (putawayzone.indexOf("外租仓") > 0 || putawayzone.indexOf("OEM") > 0 || putawayzone.indexOf("前置仓") > 0) {
                    //     var warehouse = warehouse_s.split("-")[0] + "-" + warehouse_s.split("-")[1].replace(/\d+$/, "")
                    // } else {
                    //     var warehouse = warehouse_s.split("-")[0]
                    // }
                    var warehouse = warehouse_s.split("-")[1]
                    logmsg("====wwww=" + warehouse)
                    var shipmentid = request.body.selectedRows[i].header.shipmentid
                    // var warehouse_num = $.queryService.select("basemodel")
                    //     .eq("query_type", "wms_tms_warehouse")
                    //     .eq("sou1", warehouse)
                    //     .findAll();
                    var warehouse_num_sql = "select location_xid as des from location where attribute7 = '"+ warehouse +"'";
                    var warehouse_num = $.queryService.jdbcTemplate.queryForList(warehouse_num_sql);
                    var shipment_num = $.queryService.select("shipment")
                        .eq("shipment_xid", shipmentid)
                        .findAll();
                    logmsg("====" + shipment_num.size())
                    if (shipment_num.size() < 1) {
                        throw "运单号：" + shipmentid + "在TMS中不存在"
                    }
                    if (warehouse_num.size() > 0) {
                        var tms_warehouse = warehouse_num[0].des
                        var podno = request.body.selectedRows[i].header.podno;
                        var bl = request.body.selectedRows[i].header.bl;

                        var pi = request.body.selectedRows[i].header.pi;
                        logmsg("-------------pi-------" + pi)
                        var type = request.body.selectedRows[i].header.type;
                        var power_s = request.body.selectedRows[i].header.power;
                        var power = power_s;
                        var qty = request.body.selectedRows[i].header.qty;
                        var partno = request.body.selectedRows[i].header.partno;
                        var totalvol = request.body.selectedRows[i].header.totalvol;
                        var containerNo = request.body.selectedRows[i].header.containerno;
                        var sealNo = request.body.selectedRows[i].header.sealno;
                        var tareweight = request.body.selectedRows[i].header.tareweight;
                        var truckno = request.body.selectedRows[i].header.truckno;
                        var loadtime = request.body.selectedRows[i].header.loadtime;
                        var leavetime = request.body.selectedRows[i].header.leavetime;
                        var pkgs = request.body.selectedRows[i].header.pkgs;
                        var gw = request.body.selectedRows[i].header.gw;
                        var mea = request.body.selectedRows[i].header.mea;
                        var remark = request.body.selectedRows[i].header.remark;
                        var destlocation = request.body.selectedRows[i].header.destlocation;
                        var clearing_company = request.body.selectedRows[i].header.clearing_company;
                        var clearing_company_erpid = request.body.selectedRows[i].header.clearing_company_erpid;
                        var creat_team = request.body.selectedRows[i].header.creat_team;
                        var create_user = request.body.selectedRows[i].header.insert_user
                        var customer = request.body.selectedRows[i].header.customer
                        var reservation_number = request.body.selectedRows[i].header.reservation_number
                        var attribute1 = request.body.selectedRows[i].header.attribute1
                        var attribute2 = request.body.selectedRows[i].header.attribute2
                        var attribute3 = request.body.selectedRows[i].header.attribute3
                        logmsg("----creat_team-------" + creat_team)
                        var cost_center = creat_team
                        // 去除创团校验
                        // if ((shipment_num[0].parcel_zone).indexOf('料件') < 0) {
                        //     var sou1 = $.queryService.select("basemodel")
                        //         .eq("sou1", creat_team)
                        //         .in("query_type", "CREATE_TEAM_TO_COST_CENTER,SALE_ZONE_TO_COST_CENTER").findAll();
                        //     if (sou1.length == 0) {
                        //         throw "创团：" + creat_team + "找不到对应关系"
                        //     }
                        //     cost_center = sou1[0].des
                        // }
                        logmsg("----cost_center-------" + cost_center)
                        var clearing_company_name = request.body.selectedRows[i].header.clearing_company_name;
                        var so = request.body.selectedRows[i].header.so;
                        var so_line = request.body.selectedRows[i].header.so_line;

                        var shipment_loadbox_t = common.hashMap();
                        shipment_loadbox_t.put("shipmentid", shipmentid);
                        shipment_loadbox_t.put("truckno", truckno);
                        shipment_loadbox_t.put("podno", podno);
                        shipment_loadbox_t.put("bl", bl);
                        shipment_loadbox_t.put("lotno", lotNo);
                        shipment_loadbox_t.put("pi", pi);
                        shipment_loadbox_t.put("type", type);
                        shipment_loadbox_t.put("power", power);
                        shipment_loadbox_t.put("qty", qty);
                        shipment_loadbox_t.put("partno", partno);
                        shipment_loadbox_t.put("totalvol", totalvol);
                        shipment_loadbox_t.put("warehouse", tms_warehouse);
                        shipment_loadbox_t.put("containerno", containerNo);
                        shipment_loadbox_t.put("sealno", sealNo);
                        shipment_loadbox_t.put("tareweight", tareweight);
                        shipment_loadbox_t.put("loadtime", loadtime);
                        shipment_loadbox_t.put("leavetime", leavetime);
                        shipment_loadbox_t.put("pkgs", pkgs);
                        shipment_loadbox_t.put("gw", gw);
                        shipment_loadbox_t.put("mea", mea);
                        shipment_loadbox_t.put("remark", remark);
                        shipment_loadbox_t.put("destlocation", destlocation);
                        shipment_loadbox_t.put("clearing_company", clearing_company);
                        shipment_loadbox_t.put("clearing_company_erpid", clearing_company_erpid);
                        shipment_loadbox_t.put("clearing_company_name", clearing_company_name);
                        shipment_loadbox_t.put("creat_team", cost_center);
                        shipment_loadbox_t.put("so", so);
                        shipment_loadbox_t.put("so_line", so_line);
                        shipment_loadbox_t.put("bill_type", bill_type);
                        shipment_loadbox_t.put("create_user", create_user);
                        shipment_loadbox_t.put("customer", customer);
                        shipment_loadbox_t.put("reservation_number", reservation_number);
                        shipment_loadbox_t.put("attribute1", attribute1);
                        shipment_loadbox_t.put("attribute2", attribute2);
                        shipment_loadbox_t.put("attribute3", attribute3);
                        var shipmentid_num = $.queryService.select("shipment").eq("shipment_xid", shipmentid).findAll();
                        var parcel_zone = shipmentid_num[0].parcel_zone
                        shipment_loadbox_t.put("parcel_zone", parcel_zone);
                        logmsg("====================parcel_zone=" + parcel_zone)
                        $.queryService.insert("shipment_loadbox", shipment_loadbox_t);
                        // logmsg("========clearing_company====="+clearing_company)
                        //   logmsg("========clearing_company_erpid====="+clearing_company_erpid)
                        //     logmsg("========clearing_company_name====="+clearing_company_name)
                        // 更新shipment
                        var shipment_loadbox_otm_map = common.hashMap();
                        shipment_loadbox_otm_map.put("shipmentid", shipmentid);
                        shipment_loadbox_otm_map.put("truckno", truckno);
                        shipment_loadbox_otm_map.put("podno", podno);
                        shipment_loadbox_otm_map.put("bl", bl);
                        shipment_loadbox_otm_map.put("lotno", lotNo);
                        shipment_loadbox_otm_map.put("pi", pi);
                        shipment_loadbox_otm_map.put("type", type);
                        shipment_loadbox_otm_map.put("power", power);
                        shipment_loadbox_otm_map.put("qty", qty);
                        shipment_loadbox_otm_map.put("partno", partno);
                        shipment_loadbox_otm_map.put("totalvol", totalvol);
                        shipment_loadbox_otm_map.put("warehouse", tms_warehouse);
                        shipment_loadbox_otm_map.put("containerno", containerNo);
                        shipment_loadbox_otm_map.put("sealno", sealNo);
                        shipment_loadbox_otm_map.put("tareweight", tareweight);
                        shipment_loadbox_otm_map.put("loadtime", loadtime);
                        shipment_loadbox_otm_map.put("leavetime", leavetime);
                        shipment_loadbox_otm_map.put("pkgs", pkgs);
                        shipment_loadbox_otm_map.put("gw", gw);
                        shipment_loadbox_otm_map.put("mea", mea);
                        shipment_loadbox_otm_map.put("remark", remark);
                        shipment_loadbox_otm_map.put("destlocation", destlocation);
                        shipment_loadbox_otm_map.put("clearing_company", clearing_company);
                        shipment_loadbox_otm_map.put("clearing_company_erpid", clearing_company_erpid);
                        shipment_loadbox_otm_map.put("clearing_company_name", clearing_company_name);
                        shipment_loadbox_otm_map.put("creat_team", cost_center);
                        shipment_loadbox_otm_map.put("so", so);
                        shipment_loadbox_otm_map.put("so_line", so_line);
                        shipment_loadbox_otm_map.put("bill_type", bill_type);
                        shipment_loadbox_otm_map.put("create_user", create_user);
                        shipment_loadbox_otm_map.put("parcel_zone", parcel_zone);
                        inlandInsertAllDataList.add(shipment_loadbox_otm_map);

                        logmsg("====================运单号为" + shipmentid)
                        logmsg("====================车牌号为" + truckno)
                        containerNo=common.isNullOrEmpty(containerNo)?"":containerNo
                        sealNo=common.isNullOrEmpty(sealNo)?"":sealNo
                        truckno=common.isNullOrEmpty(truckno)?"":truckno
                        type=common.isNullOrEmpty(type)?"":type
                        totalvol=common.isNullOrEmpty(totalvol)?0:parseFloat(totalvol)
                        var load_list=$.queryService.select("shipment_loadbox").eq("shipmentid",shipmentid).findAll()
                        logmsg("====================查询到的数据为" + common.toJson(load_list))
                        if (load_list.length){
                            var containerno_set = new java.util.HashSet()
                            var sealno_set = new java.util.HashSet()
                            var truckno_set = new java.util.HashSet()
                            var type_set = new java.util.HashSet()
                            if (load_list.length){
                                load_list.forEach(function (load) {
                                    if (!common.isNullOrEmpty(load.containerno)){
                                        containerno_set.add(load.containerno)
                                    }
                                    if (!common.isNullOrEmpty(load.sealno)){
                                        sealno_set.add(load.sealno)
                                    }
                                    if (!common.isNullOrEmpty(load.truckno)){
                                        truckno_set.add(load.truckno)
                                    }
                                    if (!common.isNullOrEmpty(load.type)){
                                        type_set.add(load.type)
                                    }
                                    if (load.lotno!=lotNo || load.podno!=wmsno){
                                        totalvol+=parseFloat(load.totalvol)
                                    }
                                })
                                containerno_set.add(containerNo)
                                sealno_set.add(sealNo)
                                truckno_set.add(truckno)
                                type_set.add(type)
                            }
                            containerNo=containerno_set.toString().replace("[","").replace("]","").replaceAll(",","/")
                            sealNo=sealno_set.toString().replace("[","").replace("]","").replaceAll(",","/")
                            truckno=truckno_set.toString().replace("[","").replace("]","").replaceAll(",","/")
                            type=type_set.toString().replace("[","").replace("]","").replaceAll(",",";")
                        }
                        //更新车牌号时更新对应的订单
                        var shipment_gid_list_all=common.arrayList()
                        shipment_gid_list_all.add("TRINA."+shipmentid)
                        try {
                                common.update_or_attribute19($, shipment_gid_list_all, truckno)
                        } catch (e) {
                                logmsg("===调用更新订单车牌号报错")
                        }

                        $.jdbcTemplate.update(
                            " UPDATE SHIPMENT " +
                            " SET " +
                            // "ATTRIBUTE3 = '" +clearing_company+"' ,  "+
                            // " ATTRIBUTE19 = '" +clearing_company_name+ "' ,  "+
                            // " ATTRIBUTE4 = '" +cost_center+ "' ,  "+
                            " ATTRIBUTE16 = '" + sealNo + "' ,  " +
                            " ATTRIBUTE11 = '" + truckno + "' ,  " +
                            " ATTRIBUTE13 = '" + containerNo + "' ,  " +
                            " total_outbound_power = '" + totalvol + "' , " +
                            " item_goods = '" + type + "'  " +
                            // " ATTRIBUTE_NUMBER9 = " + clearing_company_erpid +
                            " WHERE SHIPMENT_GID IN " +
                            " (select SMT.SHIPMENT_GID " +
                            " from SHIPMENT SM " +
                            " JOIN ORDER_MOVEMENT OM " +
                            " ON SM.SHIPMENT_GID = OM.SHIPMENT_GID " +
                            " JOIN ORDER_MOVEMENT OMM " +
                            " ON OMM.ORDER_RELEASE_GID = OM.ORDER_RELEASE_GID " +
                            " JOIN SHIPMENT SMT " +
                            " ON OMM.SHIPMENT_GID = SMT.SHIPMENT_GID " +
                            " WHERE SMT.ATTRIBUTE20 = 'HQ' " +
                            " AND SM.SHIPMENT_XID = '" + shipmentid + "' ) "
                        );
                        logmsg("====================更新啦")
                        //2、修改lw_pod
                        // logmsg("--------------------shipmenti22222222222211"+shipmentid_num[0]);
                        if (_isNullOrEmpty(shipmentid_num[0].servprov_gid) && (shipmentid_num[0].inco_term_gid == 'FOB')) {
                          throw 'shipmentid'+shipmentid+'承运商为空，请先联系物流选择承运商'
                        }
                        var source_location_name = shipmentid_num[0].source_location_gid.substr(6)
                        var dest_location_name = shipmentid_num[0].dest_location_gid.substr(6)
                        var servprov_name = shipmentid_num[0].servprov_gid.substr(6)
                        //更新完费率后备用
                        var servprov_gid = shipmentid_num[0].servprov_gid
                        var attribute20 = shipmentid_num[0].attribute20
                        var attribute_number4 = shipmentid_num[0].attribute_number4
                        var start_time = shipmentid_num[0].start_time
                        var first_equipment_group_gid = shipmentid_num[0].first_equipment_group_gid
                        var lw_insert_user = shipmentid_num[0].insert_user
                        var podno_num = $.queryService.select("lw_pod").eq("pod_no", podno).findAll();

                        if (podno_num.size() == 0) {
                            var lw_pod_t = common.hashMap();
                            lw_pod_t.put("pod_no", podno);
                            lw_pod_t.put("shipment_gid", "TRINA." + shipmentid);
                            lw_pod_t.put("source_location_name", source_location_name);
                            lw_pod_t.put("dest_location_name", dest_location_name);
                            lw_pod_t.put("servprov_name", servprov_name);
                            lw_pod_t.put("pod_type", "1");
                            lw_pod_t.put("insert_user", lw_insert_user);
                            $.queryService.insert("lw_pod", lw_pod_t);
                            //var sm_sql = "update shipment set attribute_number6=NVL(ATTRIBUTE_NUMBER6,0)+1 where shipment_xid='" + shipmentid + "'"
                            var sm_sql = "update shipment set attribute_number6=(select count(1) cou from tri_lw_pod where shipment_gid='TRINA."+shipmentid+"') where shipment_xid='" + shipmentid + "'"
                            $.jdbcTemplate.update(sm_sql)
                        }else {
                          var old_shipmentid = podno_num[0].shipment_gid;
                          podno_num[0].put("pod_no", podno);
                          podno_num[0].put("shipment_gid", "TRINA." + shipmentid);
                          podno_num[0].put("source_location_name", source_location_name);
                          podno_num[0].put("dest_location_name", dest_location_name);
                          podno_num[0].put("servprov_name", servprov_name);
                          podno_num[0].put("pod_type", "1");
                          podno_num[0].put("insert_user", lw_insert_user);
                          $.queryService.update("lw_pod", podno_num[0]);
                          //var sm_sql = "update shipment set attribute_number6=NVL(ATTRIBUTE_NUMBER6,0)+1 where shipment_xid='" + shipmentid + "'"
                          var sm_sql = "update shipment set attribute_number6=(select count(1) cou from tri_lw_pod where shipment_gid='TRINA."+shipmentid+"') where shipment_xid='" + shipmentid + "'"
                          $.jdbcTemplate.update(sm_sql)
                        }


                        //只改parcel_zone海外 的箱号，封号，车牌号

                        if (parcel_zone != null) {
                            if (parcel_zone.indexOf("海外") >= 0) {
                                $.queryService.createUpdate("shipment").eq("shipment_xid", shipmentid)
                                    .set("attribute11", truckno) //车牌号
                                    .set("attribute13", containerNo) //集装箱
                                    .set("attribute16", sealNo).update() //封号

                                var sm_loadbox = $.queryService.select("shipment_loadbox")
                                    .eq("shipmentid", shipmentid)
                                    .ne("lotno", lotNo)
                                    .findAll()

                                if (sm_loadbox.length == 0) {
                                    $.jdbcTemplate.update("UPDATE SHIPMENT SET TOTAL_SHIP_UNIT_COUNT = " + pkgs +
                                        ", TOTAL_ITEM_PACKAGE_COUNT = " + qty +
                                        " WHERE SHIPMENT_XID = '" + shipmentid + "'")
                                } else {
                                    $.jdbcTemplate.update("UPDATE SHIPMENT SET TOTAL_SHIP_UNIT_COUNT = TOTAL_SHIP_UNIT_COUNT +" + pkgs +
                                        ", TOTAL_ITEM_PACKAGE_COUNT = TOTAL_ITEM_PACKAGE_COUNT +" + qty +
                                        " WHERE SHIPMENT_XID = '" + shipmentid + "'")
                                }
                            }
                        }
                        //3、修改location
                        // 230627 gaoyang 去除更新始发地和重算费率逻辑
                        // if (attribute20 == "HQ") {
                        //
                        //     //接口只有3
                        //     if (attribute_number4 == "3") {
                        //
                        //
                        //         var shipmentid_num = $.queryService.select("shipment_refnum")
                        //             .eq("shipment_gid", "TRINA." + shipmentid)
                        //             .eq("shipment_refnum_qual_gid", "TRINA.BS_NO_VES")
                        //             .findAll();
                        //         // logmsg("--------------------shipmentid_num111"+shipmentid_num[0]);
                        //         /*TODO：此处获取到陆运shipment gid
                        //     获取陆运shipmentid
                        //     */
                        //         shipmentid = shipmentid_num[0].shipment_refnum_value.substr(6)
                        //         shipmentid_num = $.queryService.select("shipment").eq("shipment_xid", shipmentid).findAll();
                        //         source_location_name = shipmentid_num[0].source_location_gid.substr(6)
                        //         start_time = shipmentid_num[0].start_time
                        //         dest_location_name = shipmentid_num[0].dest_location_gid.substr(6)
                        //         first_equipment_group_gid = shipmentid_num[0].first_equipment_group_gid.substr(6)
                        //
                        //         if (attribute_number4 == "2") {
                        //             logmsg("-----attribute_number4=2--");
                        //         }
                        //         if (attribute_number4 == "1") {
                        //             logmsg("-----attribute_number4=1--");
                        //         }
                        //         if (source_location_name != tms_warehouse) {
                        //             logmsg("===========不相等啊===")
                        //             $.queryService.createUpdate("shipment").eq("shipment_xid", shipmentid)
                        //                 .set("source_location_gid", "TRINA." + tms_warehouse).update()
                        //
                        //             //4、修改rate_geo_gid
                        //             // logmsg("--------------------shipmentid"+shipmentid);
                        //             // logmsg("--------------------start_time"+start_time);
                        //             var rate_geo_datas = $.queryService.select("rgOverseaInLandQuery")
                        //                 .eq("attribute20", "海外国内陆运标准费率")
                        //                 .eq("x_lane_gid__source_location_gid", "TRINA." + tms_warehouse)
                        //                 .eq("x_lane_gid__dest_location_gid", "TRINA." + dest_location_name)
                        //                 .eq("attribute19", first_equipment_group_gid)
                        //                 .le("effective_date", start_time)
                        //                 .ge("expiration_date", start_time)
                        //                 .orderBy("insert_date", "DESC")
                        //                 .findAll();
                        //             // logmsg("--------------------rate_geo_datas"+rate_geo_datas[0]);
                        //             if (rate_geo_datas.size() > 0) {
                        //                 var rate_geo_gid = rate_geo_datas[0].rate_geo_gid
                        //                 $.queryService.createUpdate("shipment").eq("shipment_xid", shipmentid)
                        //                     .set("rate_geo_gid", rate_geo_gid).set("rate_geo_attribute11", rate_geo_datas[0].attribute11).set("rate_geo_attribute20", rate_geo_datas[0].attribute20).update()
                        //             } else {
                        //                 var city_data = $.queryService.select("location").eq("location_xid", tms_warehouse).findAll();
                        //                 if (city_data.size() > 0) {
                        //                     var city = city_data[0].city
                        //                     var rate_geo_datas = $.queryService.select("rgOverseaInLandQuery")
                        //                         .eq("attribute20", "海外国内陆运标准费率")
                        //                         .eq("x_lane_gid__source_city", city)
                        //                         .eq("x_lane_gid__dest_location_gid", "TRINA." + dest_location_name)
                        //                         .eq("attribute19", first_equipment_group_gid)
                        //                         .le("effective_date", start_time)
                        //                         .ge("expiration_date", start_time)
                        //                         .orderBy("insert_date", "DESC")
                        //                         .findAll();
                        //                     if (rate_geo_datas.size() > 0) {
                        //                         var rate_geo_gid = rate_geo_datas[0].rate_geo_gid
                        //                         $.queryService.createUpdate("shipment").eq("shipment_xid", shipmentid)
                        //                             .set("rate_geo_gid", rate_geo_gid).set("rate_geo_attribute11", rate_geo_datas[0].attribute11).set("rate_geo_attribute20", rate_geo_datas[0].attribute20).update()
                        //                     }
                        //                 }
                        //             }
                        //             //调用agent event
                        //             $.jdbcTemplate.update("INSERT INTO glogowner.PROCESS_CONTROL_REQUEST" +
                        //                 "(PROCESS_CONTROL_REQUEST_ID," +
                        //                 "TOPIC_ALIAS_GID," +
                        //                 "TOPIC_CLASS_NAME," +
                        //                 "TOPIC_PARAMETERS," +
                        //                 "NEXT_PROCESS_TIME," +
                        //                 "TIME_WINDOW_GID," +
                        //                 "NUM_OF_CYCLES," +
                        //                 "CYCLE_DURATION," +
                        //                 "CYCLE_DURATION_BASE," +
                        //                 "CYCLE_DURATION_GID," +
                        //                 "APP_SERVER_GID," +
                        //                 "IS_TRANSIENT," +
                        //                 "DOMAIN_NAME)" +
                        //                 "VALUES" +
                        //                 "(PROCESS_CONTROL_REQUEST_SEQ.nextval," +
                        //                 "null," +
                        //                 "'glog.server.workflow.lifetime.shipment.CustomShipmentEvent'," +
                        //                 "'-agentEvent TRINA.WMS_API_AFTER_COST -shipment TRINA." + shipmentid + " -user TRINA.PC'," +
                        //                 "sysdate-1," +
                        //                 "NULL," +
                        //                 "NULL," +
                        //                 "NULL," +
                        //                 "NULL," +
                        //                 "NULL," +
                        //                 "'DEFAULT'," +
                        //                 "'N'," +
                        //                 "'TRINA')");
                        //             //更新shipment. servprov_gid
                        //             /* TODO：不能使用海运承运商更新陆运段
                        //         此处更新使用的承运商是海运段的承运商
                        //         */
                        //             // $.queryService.createUpdate("shipment").eq("shipment_xid", shipmentid)
                        //             //     .set("servprov_gid", servprov_gid).update()
                        //
                        //             // $.jdbcTemplate.update("delete from ob_line where order_base_gid = '" + order_base_gid + "'");
                        //             // var shipment_agent = common.hashMap();
                        //             //                 shipment_agent.put("topic_class_name","glog.server.workflow.lifetime.shipment.CustomShipmentEvent");
                        //             //    var topic_parameters = "-agentEvent TRINA.WMS_API_AFTER_COST -shipment TRINA."+shipmentid+" -user TRINA.trinaadmin"
                        //             //                 shipment_agent.put("topic_parameters",topic_parameters);
                        //             //    var yesdate = $.now()-1
                        //             //                 shipment_agent.put("next_process_time",yesdate);
                        //             //                 shipment_agent.put("app_server_gid","DEFAULT");
                        //             //                 shipment_agent.put("is_transient","N");
                        //             //                 shipment_agent.put("domain_name","TRINA.trinaadmin");
                        //             //                   $.queryService.insert("process_control_request", shipment_agent);
                        //             logmsg("-----------插入process_control_request完成--")
                        //             //AGENT WMS_AFTER_COST
                        //         }
                        //     }
                        // }
                        //190904 增加发出事件插入
                        _EdiEventUpdate($, shipment_num[0], 'attribute_date3', 'TRINA.DEPART_MANUAL', leavetime)
                    } else {
                        logmsg("====error:仓库对应不正确，或者shipmentID错误。=====")
                        throw "====error:仓库对应不正确，或者shipmentID错误。==="+warehouse
                    }
                } else {

                    // if (putawayzone.indexOf("外租仓") > 0 || putawayzone.indexOf("OEM") > 0 || putawayzone.indexOf("前置仓") > 0) {
                    //     var warehouse = warehouse_s.split("-")[0] + "-" + warehouse_s.split("-")[1].replace(/[0-9]/ig, "")
                    // } else {
                    //     var warehouse = warehouse_s.split("-")[0]
                    // }
                    var warehouse = warehouse_s.split("-")[1]
                    logmsg("====wwww=" + warehouse)
                    //query_type = wms_tms_warehouse
                    var shipmentid = request.body.selectedRows[i].header.shipmentid
                    // var warehouse_num = $.queryService.select("basemodel")
                    //     .eq("query_type", "wms_tms_warehouse")
                    //     .eq("sou1", warehouse)
                    //     .findAll();
                    var warehouse_num_sql = "select location_xid as des from location where attribute7 = '"+ warehouse +"'";
                    var warehouse_num = $.queryService.jdbcTemplate.queryForList(warehouse_num_sql);
                    var shipment_num = $.queryService.select("shipment")
                        .eq("shipment_xid", shipmentid)
                        .findAll();
                    logmsg("====" + shipment_num.size())
                    if (shipment_num.size() < 1) {
                        throw "运单号：" + shipmentid + "在TMS中不存在"
                    }
                    if (warehouse_num.size() > 0) {
                        var tms_warehouse = warehouse_num[0].des
                        var podno = request.body.selectedRows[i].header.podno;
                        var bl = request.body.selectedRows[i].header.bl;

                        var pi = request.body.selectedRows[i].header.pi;
                        logmsg("-------------pi-------" + pi)
                        var type = request.body.selectedRows[i].header.type;
                        var power_s = request.body.selectedRows[i].header.power;
                        var power = power_s;
                        var qty = request.body.selectedRows[i].header.qty;
                        var partno = request.body.selectedRows[i].header.partno;
                        var totalvol = request.body.selectedRows[i].header.totalvol;
                        var containerNo = request.body.selectedRows[i].header.containerno;
                        var sealNo = request.body.selectedRows[i].header.sealno;
                        var tareweight = request.body.selectedRows[i].header.tareweight;
                        var truckno = request.body.selectedRows[i].header.truckno;
                        var loadtime = request.body.selectedRows[i].header.loadtime;
                        var leavetime = request.body.selectedRows[i].header.leavetime;
                        var pkgs = request.body.selectedRows[i].header.pkgs;
                        var gw = request.body.selectedRows[i].header.gw;
                        var mea = request.body.selectedRows[i].header.mea;
                        var remark = request.body.selectedRows[i].header.remark;
                        var destlocation = request.body.selectedRows[i].header.destlocation;
                        var clearing_company = request.body.selectedRows[i].header.clearing_company;
                        var clearing_company_erpid = request.body.selectedRows[i].header.clearing_company_erpid;
                        var creat_team = request.body.selectedRows[i].header.creat_team;
                        var create_user = request.body.selectedRows[i].header.insert_user
                        logmsg("----creat_team-------" + creat_team)
                        var cost_center = creat_team
                        // 去除创团校验
                        // if ((shipment_num[0].parcel_zone).indexOf('料件') < 0) {
                        //     var sou1 = $.queryService.select("basemodel")
                        //         .eq("sou1", creat_team)
                        //         .in("query_type", "CREATE_TEAM_TO_COST_CENTER,SALE_ZONE_TO_COST_CENTER").findAll();
                        //     cost_center = sou1[0].des
                        // }
                        logmsg("----cost_center-------" + cost_center)
                        var clearing_company_name = request.body.selectedRows[i].header.clearing_company_name;
                        var so = request.body.selectedRows[i].header.so;
                        var so_line = request.body.selectedRows[i].header.so_line;

                        var shipment_loadbox_otm_map = common.hashMap();
                        shipment_loadbox_otm_map.put("shipmentid", shipmentid);
                        shipment_loadbox_otm_map.put("truckno", truckno);
                        shipment_loadbox_otm_map.put("podno", podno);
                        shipment_loadbox_otm_map.put("bl", bl);
                        shipment_loadbox_otm_map.put("lotno", lotNo);
                        shipment_loadbox_otm_map.put("pi", pi);
                        shipment_loadbox_otm_map.put("type", type);
                        shipment_loadbox_otm_map.put("power", power);
                        shipment_loadbox_otm_map.put("qty", qty);
                        shipment_loadbox_otm_map.put("partno", partno);
                        shipment_loadbox_otm_map.put("totalvol", totalvol);
                        shipment_loadbox_otm_map.put("warehouse", tms_warehouse);
                        shipment_loadbox_otm_map.put("containerno", containerNo);
                        shipment_loadbox_otm_map.put("sealno", sealNo);
                        shipment_loadbox_otm_map.put("tareweight", tareweight);
                        shipment_loadbox_otm_map.put("loadtime", loadtime);
                        shipment_loadbox_otm_map.put("leavetime", leavetime);
                        shipment_loadbox_otm_map.put("pkgs", pkgs);
                        shipment_loadbox_otm_map.put("gw", gw);
                        shipment_loadbox_otm_map.put("mea", mea);
                        shipment_loadbox_otm_map.put("remark", remark);
                        shipment_loadbox_otm_map.put("destlocation", destlocation);
                        shipment_loadbox_otm_map.put("clearing_company", clearing_company);
                        shipment_loadbox_otm_map.put("clearing_company_erpid", clearing_company_erpid);
                        shipment_loadbox_otm_map.put("clearing_company_name", clearing_company_name);
                        shipment_loadbox_otm_map.put("creat_team", cost_center);
                        shipment_loadbox_otm_map.put("so", so);
                        shipment_loadbox_otm_map.put("so_line", so_line);
                        shipment_loadbox_otm_map.put("bill_type", bill_type);
                        shipment_loadbox_otm_map.put("create_user", create_user);
                        shipment_loadbox_otm_map.put("parcel_zone", shipment_num[0].parcel_zone);
                        inlandInsertAllDataList.add(shipment_loadbox_otm_map);

                        for (var f = 0; f < lotNo_num.length; f++) {
                            lotNo_num[f].put("shipmentid", shipmentid);
                            lotNo_num[f].put("truckno", truckno);
                            lotNo_num[f].put("podno", podno);
                            lotNo_num[f].put("bl", bl);
                            lotNo_num[f].put("lotno", lotNo);
                            lotNo_num[f].put("pi", pi);
                            lotNo_num[f].put("type", type);
                            lotNo_num[f].put("power", power);
                            lotNo_num[f].put("qty", qty);
                            lotNo_num[f].put("partno", partno);
                            lotNo_num[f].put("totalvol", totalvol);
                            lotNo_num[f].put("warehouse", tms_warehouse);
                            lotNo_num[f].put("containerno", containerNo);
                            lotNo_num[f].put("sealno", sealNo);
                            lotNo_num[f].put("tareweight", tareweight);
                            lotNo_num[f].put("loadtime", loadtime);
                            lotNo_num[f].put("leavetime", leavetime);
                            lotNo_num[f].put("pkgs", pkgs);
                            lotNo_num[f].put("gw", gw);
                            lotNo_num[f].put("mea", mea);
                            lotNo_num[f].put("remark", remark);
                            lotNo_num[f].put("destlocation", destlocation);
                            lotNo_num[f].put("clearing_company", clearing_company);
                            lotNo_num[f].put("clearing_company_erpid", clearing_company_erpid);
                            lotNo_num[f].put("clearing_company_name", clearing_company_name);
                            lotNo_num[f].put("creat_team", cost_center);
                            lotNo_num[f].put("so", so);
                            lotNo_num[f].put("so_line", so_line);
                            lotNo_num[f].put("bill_type", bill_type);
                            lotNo_num[f].put("create_user", create_user);
                            var shipmentid_num = $.queryService.select("shipment").eq("shipment_xid", shipmentid).findAll();
                            var parcel_zone = shipmentid_num[0].parcel_zone
                            lotNo_num[f].put("parcel_zone", parcel_zone);
                            logmsg("====================parcel_zone=" + parcel_zone);
                            $.queryService.update("shipment_loadbox", lotNo_num[f]);

                            // logmsg("========clearing_company====="+clearing_company)
                            //   logmsg("========clearing_company_erpid====="+clearing_company_erpid)
                            //     logmsg("========clearing_company_name====="+clearing_company_name)
                            // 更新shipment
                        }
                        logmsg("====================运单号为" + shipmentid)
                        logmsg("====================车牌号为" + truckno)
                        containerNo=common.isNullOrEmpty(containerNo)?"":containerNo
                        sealNo=common.isNullOrEmpty(sealNo)?"":sealNo
                        truckno=common.isNullOrEmpty(truckno)?"":truckno
                        type=common.isNullOrEmpty(type)?"":type
                        totalvol=common.isNullOrEmpty(totalvol)?0:parseFloat(totalvol)
                        var load_list=$.queryService.select("shipment_loadbox").eq("shipmentid",shipmentid).findAll()
                        logmsg("====================查询到的数据为" + common.toJson(load_list))
                        if (load_list.length){
                            var containerno_set = new java.util.HashSet()
                            var sealno_set = new java.util.HashSet()
                            var truckno_set = new java.util.HashSet()
                            var type_set = new java.util.HashSet()
                            if (load_list.length){
                                load_list.forEach(function (load) {
                                    if (!common.isNullOrEmpty(load.containerno)){
                                        containerno_set.add(load.containerno)
                                    }
                                    if (!common.isNullOrEmpty(load.sealno)){
                                        sealno_set.add(load.sealno)
                                    }
                                    if (!common.isNullOrEmpty(load.truckno)){
                                        truckno_set.add(load.truckno)
                                    }
                                    if (!common.isNullOrEmpty(load.type)){
                                        type_set.add(load.type)
                                    }
                                    if (load.lotno!=lotNo || load.podno!=wmsno){
                                        totalvol+=parseFloat(load.totalvol)
                                    }
                                })
                                containerno_set.add(containerNo)
                                sealno_set.add(sealNo)
                                truckno_set.add(truckno)
                                type_set.add(type)
                            }
                            containerNo=containerno_set.toString().replace("[","").replace("]","").replaceAll(",","/")
                            sealNo=sealno_set.toString().replace("[","").replace("]","").replaceAll(",","/")
                            truckno=truckno_set.toString().replace("[","").replace("]","").replaceAll(",","/")
                            type=type_set.toString().replace("[","").replace("]","").replaceAll(",",";")
                        }
                        //更新车牌号时更新对应的订单
                        var shipment_gid_list_all=common.arrayList()
                        shipment_gid_list_all.add("TRINA."+shipmentid)
                        try {
                            common.update_or_attribute19($, shipment_gid_list_all, truckno)
                        } catch (e) {
                            logmsg("===调用更新订单车牌号报错")
                        }
                        $.jdbcTemplate.update(
                            " UPDATE SHIPMENT " +
                            " SET " +
                            // " ATTRIBUTE3 = '" +clearing_company+"' ,  "+
                            // " ATTRIBUTE19 = '" +clearing_company_name+ "' ,  "+
                            // " ATTRIBUTE4 = '" +cost_center+ "' ,  "+
                            " ATTRIBUTE16 = '" + sealNo + "' ,  " +
                            " ATTRIBUTE11 = '" + truckno + "' ,  " +
                            " ATTRIBUTE13 = '" + containerNo + "' ,  " +
                            " total_outbound_power = " + totalvol + " , " +
                            " item_goods = '" + type + "'  " +
                            // " ATTRIBUTE_NUMBER9 = " + clearing_company_erpid +
                            " WHERE SHIPMENT_GID IN " +
                            " (select SMT.SHIPMENT_GID " +
                            " from SHIPMENT SM " +
                            " JOIN ORDER_MOVEMENT OM " +
                            " ON SM.SHIPMENT_GID = OM.SHIPMENT_GID " +
                            " JOIN ORDER_MOVEMENT OMM " +
                            " ON OMM.ORDER_RELEASE_GID = OM.ORDER_RELEASE_GID " +
                            " JOIN SHIPMENT SMT " +
                            " ON OMM.SHIPMENT_GID = SMT.SHIPMENT_GID " +
                            " WHERE SMT.ATTRIBUTE20 = 'HQ' " +
                            " AND SM.SHIPMENT_XID = '" + shipmentid + "' ) "
                        );
                        //2、修改lw_pod
                        // logmsg("--------------------shipmenti22222222222211"+shipmentid_num[0]);
                        var source_location_name = shipmentid_num[0].source_location_gid.substr(6)
                        var dest_location_name = shipmentid_num[0].dest_location_gid.substr(6)
                        var servprov_name = shipmentid_num[0].servprov_gid.substr(6)
                        //更新完费率后备用
                        var servprov_gid = shipmentid_num[0].servprov_gid
                        var attribute20 = shipmentid_num[0].attribute20
                        var attribute_number4 = shipmentid_num[0].attribute_number4
                        var start_time = shipmentid_num[0].start_time
                        var first_equipment_group_gid = shipmentid_num[0].first_equipment_group_gid
                        var lw_insert_user = shipmentid_num[0].insert_user
                        var podno_num = $.queryService.select("lw_pod").eq("pod_no", podno).findAll();

                        if (podno_num.size() == 0) {
                            var lw_pod_t = common.hashMap();
                            lw_pod_t.put("pod_no", podno);
                            lw_pod_t.put("shipment_gid", "TRINA." + shipmentid);
                            lw_pod_t.put("source_location_name", source_location_name);
                            lw_pod_t.put("dest_location_name", dest_location_name);
                            lw_pod_t.put("servprov_name", servprov_name);
                            lw_pod_t.put("pod_type", "1");
                            lw_pod_t.put("insert_user", lw_insert_user);
                            $.queryService.insert("lw_pod", lw_pod_t);
                            //var sm_sql = "update shipment set attribute_number6=NVL(ATTRIBUTE_NUMBER6,0)+1 where shipment_xid='" + shipmentid + "'"
                            var sm_sql = "update shipment set attribute_number6=(select count(1) cou from tri_lw_pod where shipment_gid='TRINA."+shipmentid+"') where shipment_xid='" + shipmentid + "'"
                            $.jdbcTemplate.update(sm_sql)
                        }else {
                          var old_shipmentid = podno_num[0].shipment_gid;
                          podno_num[0].put("pod_no", podno);
                          podno_num[0].put("shipment_gid", "TRINA." + shipmentid);
                          podno_num[0].put("source_location_name", source_location_name);
                          podno_num[0].put("dest_location_name", dest_location_name);
                          podno_num[0].put("servprov_name", servprov_name);
                          podno_num[0].put("pod_type", "1");
                          podno_num[0].put("insert_user", lw_insert_user);
                          $.queryService.update("lw_pod", podno_num[0]);
                          //var sm_sql = "update shipment set attribute_number6=NVL(ATTRIBUTE_NUMBER6,0)+1 where shipment_xid='" + shipmentid + "'"
                          var sm_sql = "update shipment set attribute_number6=(select count(1) cou from tri_lw_pod where shipment_gid='TRINA."+shipmentid+"') where shipment_xid='" + shipmentid + "'"
                          $.jdbcTemplate.update(sm_sql)
                        }


                        //只改parcel_zone海外 的箱号，封号，车牌号

                        if (parcel_zone != null) {
                            if (parcel_zone.indexOf("海外") >= 0) {
                                $.queryService.createUpdate("shipment").eq("shipment_xid", shipmentid)
                                    .set("attribute11", truckno) //车牌号
                                    .set("attribute13", containerNo) //集装箱
                                    .set("attribute16", sealNo).update() //封号

                                var sm_loadbox = $.queryService.select("shipment_loadbox")
                                    .eq("shipmentid", shipmentid)
                                    .ne("lotno", lotNo)
                                    .findAll()

                                if (sm_loadbox.length == 0) {
                                    $.jdbcTemplate.update("UPDATE SHIPMENT SET TOTAL_SHIP_UNIT_COUNT = " + pkgs +
                                        ", TOTAL_ITEM_PACKAGE_COUNT = " + qty +
                                        " WHERE SHIPMENT_XID = '" + shipmentid + "'")
                                } else {
                                    $.jdbcTemplate.update("UPDATE SHIPMENT SET TOTAL_SHIP_UNIT_COUNT = TOTAL_SHIP_UNIT_COUNT +" + pkgs +
                                        ", TOTAL_ITEM_PACKAGE_COUNT = TOTAL_ITEM_PACKAGE_COUNT +" + qty +
                                        " WHERE SHIPMENT_XID = '" + shipmentid + "'")
                                }
                            }
                        }
                        //3、修改location
                        // if (attribute20 == "HQ") {
                        //
                        //     //接口只有3
                        //     if (attribute_number4 == "3") {
                        //
                        //
                        //         var shipmentid_num = $.queryService.select("shipment_refnum")
                        //             .eq("shipment_gid", "TRINA." + shipmentid)
                        //             .eq("shipment_refnum_qual_gid", "TRINA.BS_NO_VES")
                        //             .findAll();
                        //         // logmsg("--------------------shipmentid_num111"+shipmentid_num[0]);
                        //         shipmentid = shipmentid_num[0].shipment_refnum_value.substr(6)
                        //         shipmentid_num = $.queryService.select("shipment").eq("shipment_xid", shipmentid).findAll();
                        //         source_location_name = shipmentid_num[0].source_location_gid.substr(6)
                        //         start_time = shipmentid_num[0].start_time
                        //         dest_location_name = shipmentid_num[0].dest_location_gid.substr(6)
                        //         first_equipment_group_gid = shipmentid_num[0].first_equipment_group_gid.substr(6)
                        //
                        //         if (attribute_number4 == "2") {
                        //             logmsg("-----attribute_number4=2--");
                        //         }
                        //         if (attribute_number4 == "1") {
                        //             logmsg("-----attribute_number4=1--");
                        //         }
                        //         if (source_location_name != tms_warehouse) {
                        //             logmsg("===========不相等啊===")
                        //             $.queryService.createUpdate("shipment").eq("shipment_xid", shipmentid)
                        //                 .set("source_location_gid", "TRINA." + tms_warehouse).update()
                        //
                        //             //4、修改rate_geo_gid
                        //             // logmsg("--------------------shipmentid"+shipmentid);
                        //             // logmsg("--------------------start_time"+start_time);
                        //             var rate_geo_datas = $.queryService.select("rate_geoQuery")
                        //                 .eq("attribute20", "海外国内陆运标准费率")
                        //                 .eq("x_lane_gid__source_location_gid", "TRINA." + tms_warehouse)
                        //                 .eq("x_lane_gid__dest_location_gid", "TRINA." + dest_location_name)
                        //                 .eq("attribute19", first_equipment_group_gid)
                        //                 .le("effective_date", start_time)
                        //                 .ge("expiration_date", start_time)
                        //                 .orderBy("insert_date", "DESC")
                        //                 .findAll();
                        //             // logmsg("--------------------rate_geo_datas"+rate_geo_datas[0]);
                        //             if (rate_geo_datas.size() > 0) {
                        //                 var rate_geo_gid = rate_geo_datas[0].rate_geo_gid
                        //                 $.queryService.createUpdate("shipment").eq("shipment_xid", shipmentid)
                        //                     .set("rate_geo_gid", rate_geo_gid).set("rate_geo_attribute11", rate_geo_datas[0].attribute11).set("rate_geo_attribute20", rate_geo_datas[0].attribute20).update()
                        //             } else {
                        //                 var city_data = $.queryService.select("location").eq("location_xid", tms_warehouse).findAll();
                        //                 if (city_data.size() > 0) {
                        //                     var city = city_data.city
                        //                     var rate_geo_datas = $.queryService.select("rate_geoQuery")
                        //                         .eq("attribute20", "海外国内陆运标准费率")
                        //                         .eq("x_lane_gid__source_city", city)
                        //                         .eq("x_lane_gid__dest_location_gid", "TRINA." + dest_location_name)
                        //                         .eq("attribute19", first_equipment_group_gid)
                        //                         .le("effective_date", start_time)
                        //                         .ge("expiration_date", start_time)
                        //                         .orderBy("insert_date", "DESC")
                        //                         .findAll();
                        //                     if (rate_geo_datas.size() > 0) {
                        //                         var rate_geo_gid = rate_geo_datas[0].rate_geo_gid
                        //                         $.queryService.createUpdate("shipment").eq("shipment_xid", shipmentid)
                        //                             .set("rate_geo_gid", rate_geo_gid).set("rate_geo_attribute11", rate_geo_datas[0].attribute11).set("rate_geo_attribute20", rate_geo_datas[0].attribute20).update()
                        //                     }
                        //                 }
                        //             }
                        //             //调用agent event
                        //             $.jdbcTemplate.update("INSERT INTO glogowner.PROCESS_CONTROL_REQUEST" +
                        //                 "(PROCESS_CONTROL_REQUEST_ID," +
                        //                 "TOPIC_ALIAS_GID," +
                        //                 "TOPIC_CLASS_NAME," +
                        //                 "TOPIC_PARAMETERS," +
                        //                 "NEXT_PROCESS_TIME," +
                        //                 "TIME_WINDOW_GID," +
                        //                 "NUM_OF_CYCLES," +
                        //                 "CYCLE_DURATION," +
                        //                 "CYCLE_DURATION_BASE," +
                        //                 "CYCLE_DURATION_GID," +
                        //                 "APP_SERVER_GID," +
                        //                 "IS_TRANSIENT," +
                        //                 "DOMAIN_NAME)" +
                        //                 "VALUES" +
                        //                 "(PROCESS_CONTROL_REQUEST_SEQ.nextval," +
                        //                 "null," +
                        //                 "'glog.server.workflow.lifetime.shipment.CustomShipmentEvent'," +
                        //                 "'-agentEvent TRINA.WMS_API_AFTER_COST -shipment TRINA." + shipmentid + " -user TRINA.PC'," +
                        //                 "sysdate-1," +
                        //                 "NULL," +
                        //                 "NULL," +
                        //                 "NULL," +
                        //                 "NULL," +
                        //                 "NULL," +
                        //                 "'DEFAULT'," +
                        //                 "'N'," +
                        //                 "'TRINA')");
                        //             //更新shipment. servprov_gid
                        //             //TODO：还有
                        //             // $.queryService.createUpdate("shipment").eq("shipment_xid", shipmentid)
                        //             //     .set("servprov_gid", servprov_gid).update()
                        //             // $.jdbcTemplate.update("delete from ob_line where order_base_gid = '" + order_base_gid + "'");
                        //             // var shipment_agent = common.hashMap();
                        //             //                 shipment_agent.put("topic_class_name","glog.server.workflow.lifetime.shipment.CustomShipmentEvent");
                        //             //    var topic_parameters = "-agentEvent TRINA.WMS_API_AFTER_COST -shipment TRINA."+shipmentid+" -user TRINA.trinaadmin"
                        //             //                 shipment_agent.put("topic_parameters",topic_parameters);
                        //             //    var yesdate = $.now()-1
                        //             //                 shipment_agent.put("next_process_time",yesdate);
                        //             //                 shipment_agent.put("app_server_gid","DEFAULT");
                        //             //                 shipment_agent.put("is_transient","N");
                        //             //                 shipment_agent.put("domain_name","TRINA.trinaadmin");
                        //             //                   $.queryService.insert("process_control_request", shipment_agent);
                        //             logmsg("-----------插入process_control_request完成--")
                        //             //AGENT WMS_AFTER_COST
                        //         }
                        //     }
                        // }
                        //190904 增加发出事件插入
                        _EdiEventUpdate($, shipment_num[0], 'attribute_date3', 'TRINA.DEPART_MANUAL', leavetime)
                    } else {
                        logmsg("====error:仓库对应不正确，或者shipmentID错误。=====")
                        throw "====error:仓库对应不正确，或者shipmentID错误。====="+warehouse
                    }

                }
            } else if (bill_type == '自提') {
                var podno_num = $.queryService.select("lw_pod").eq("pod_no", request.body.selectedRows[i].header.podno).findAll();
                if (podno_num.size() == 0) {
                    logmsg("-------------pi1-------" + request.body.selectedRows[i].header.pi)
                    var lw_pod_t = common.hashMap();
                    lw_pod_t.put("pod_no", request.body.selectedRows[i].header.podno);
                    lw_pod_t.put("source_location_name", putawayzone);
                    lw_pod_t.put("pi", request.body.selectedRows[i].header.pi);
                    lw_pod_t.put("so", request.body.selectedRows[i].header.so);
                    lw_pod_t.put("pod_type", "0");
                    lw_pod_t.put("create_user", request.body.selectedRows[i].header.insert_user);
                    $.queryService.insert("lw_pod", lw_pod_t);
                } else {
                    logmsg("===error:货单编号" + request.body.selectedRows[i].header.podno + "已存在===")
                }
            } else if (bill_type == '海外') {
                var header = request.body.selectedRows[i].header;
                logmsg("===========header==========" + header);
                var lotNo = header.lotno;
                var wmsno = header.podno;
                var so_line = header.so_line;
                // 2023-08-24 海外POD改造，将数据按podno、lotno、soLine汇总
                var weiyibiaoshi = wmsno + '-' + lotNo + '-' + so_line;
                logmsg("======overSeaGroupMap=======" + overSeaGroupMap);
                if (common.isNullOrEmpty(overSeaGroupMap.get(weiyibiaoshi))) {
                  var list = common.arrayList();
                  list.add(header)
                  overSeaGroupMap.put(weiyibiaoshi,list);
                }else {
                  overSeaGroupMap.get(weiyibiaoshi).add(header);
                }
                continue;
            }
        } catch (e) {
            message+='第'+parseInt(i+1)+"条报错为:"+e
            update_flag=false
        }
        if (update_flag){
            var shipment_gid="TRINA."+shipment_xid
            update_list.add(shipment_gid)
            var sql="SELECT SHIPMENT_GID FROM  ORDER_MOVEMENT om2 WHERE ORDER_RELEASE_GID =(SELECT ORDER_RELEASE_GID FROM ORDER_MOVEMENT om WHERE SHIPMENT_GID ='"+shipment_gid+"') AND SHIPMENT_GID!='"+shipment_gid+"'";
            var gid_list = $.jdbcTemplate.queryForList(sql);
            if (gid_list.length){
                update_list.add(gid_list[0].SHIPMENT_GID)
            }
            logmsg("==========运单号为"+common.toJson(update_list))

        }
    }
    logmsg("======overSeaGroupMap=======" + overSeaGroupMap);
    logmsg("======inlandInsertAllDataLis.lengtht=======" + inlandInsertAllDataList.length);
    try {
      if (inlandInsertAllDataList.length > 0) {
        $.queryService.batchInsert("shipment_loadbox_otm", inlandInsertAllDataList);
      }
      for (var key in overSeaGroupMap) {
        var groupList = overSeaGroupMap.get(key);
        var splitKeyList = key.toString().split('-');
        if (splitKeyList.length >= 3) {
          //构造汇总数据
          var insert_map = common.hashMap();
          //20240531 根据“-”取值
          var pod_no = key.substring(0, key.indexOf('-'));//splitKeyList[0];
          var lotNo = key.substring(key.indexOf('-') + 1, key.lastIndexOf('-'));//splitKeyList[1];
          var so_line =key.substring(key.lastIndexOf('-')+1,key.length);// splitKeyList[2];
          var lotNo_num = $.queryService.select("shipment_loadbox").eq("lotno", lotNo).eq("podno", wmsno).eq("so_line",so_line).findAll();
          var lotLine_num = $.queryService.select("lw_pod_lotline").eq("lotno", lotNo).eq("pod_no", pod_no).eq("so_line",so_line).findAll();
          logmsg("======lotNo_num=======" + lotNo_num);
          logmsg("======lotLine_num=======" + lotLine_num);

          insert_map.put('pod_no', pod_no);
          insert_map.put('lotno', lotNo);
          insert_map.put('so_line', so_line);
          insert_map.put('warehouse', null);
          insert_map.put('bl', null);
          insert_map.put('pi', null);//header.pi;
          insert_map.put('type', null);//header.type;
          insert_map.put('power', null);//header.power
          insert_map.put('qty', null);//header.qty;
          insert_map.put('partno', null);//header.partno;
          insert_map.put('totalvol', null);//header.totalvol;
          insert_map.put('containerno', null);//header.containerno;
          insert_map.put('sealno', null);//header.sealno;
          insert_map.put('tareweight', null);//header.tareweight;
          insert_map.put('truckno', null);//header.truckno;
          insert_map.put('loadtime', null);//header.loadtime;
          insert_map.put('leavetime', null);//header.leavetime;
          insert_map.put('pkgs', null);//header.pkgs;
          insert_map.put('gw', null);//header.gw;
          insert_map.put('mea', null);//header.mea;
          insert_map.put('remark', null);//header.remark;
          insert_map.put('destlocation', null);//header.destlocation;
          insert_map.put('clearing_company', null);//header.clearing_company;
          insert_map.put('clearing_company_erpid', null);//header.clearing_company_erpid;
          insert_map.put('creat_team', null);//header.creat_team;
          insert_map.put('create_user', null);//header.insert_user
          insert_map.put('cost_center', null);//header.creat_team;
          insert_map.put('clearing_company_name', null);//header.clearing_company_name;
          insert_map.put('so', null);//header.so;
          insert_map.put('servprov', null);//header.servprov; //物流供应商
          insert_map.put('servprov_gid', null);//header.servprov_gid; //物流供应商
          insert_map.put('servprov_name', null);//header.servprov_name; //物流供应商
          insert_map.put('wms_servprov', null);//header.wms_servprov; //仓储供应商
          insert_map.put('wms_servprov_name', null);//header.wms_servprov_name; //仓储供应商
          insert_map.put('bill_type', '海外');//header.bill_type; //bill_type
          insert_map.put('zone', null);//header.zone; //zone
          insert_map.put('customer', null);
          insert_map.put('reservation_number', null);
          insert_map.put('attribute1', null);
          insert_map.put('attribute2', null);
          insert_map.put('attribute3', null);
          for (var j = 0; j < groupList.length; j++) {
            var header = groupList[j];
            var servprov = header.servprov; //物流供应商
            var servprov_name = header.servprov_name; //物流供应商
            var wms_servprov = header.wms_servprov; //仓储供应商
            var wms_servprov_name = header.wms_servprov_name; //仓储供应商
            var agent_code = header.agent_code; //仓储供应商erpid
            var warehouse = header.warehouse; //发货仓库
            logmsg("======warehouse=======" + warehouse);
            var zone = '';  //区域
            var type = header.type; //type
            var power = header.power; //power
            var so = header.so; //so
            var totalvol = header.totalvol; //totalvol
            var qty = header.qty; //qty

            var bl = header.bl;
            var pi = header.pi;
            logmsg("-------------pi-------" + pi)
            var type = header.type;
            var partno = header.partno;
            var containerno = header.containerno;
            var sealno = header.sealno;
            var tareweight = header.tareweight;
            var truckno = header.truckno;
            var loadtime = header.loadtime;
            var leavetime = header.leavetime;
            var pkgs = header.pkgs;
            var gw = header.gw;
            var mea = header.mea;
            var remark = header.remark;
            var destlocation = header.destlocation;
            var clearing_company = header.clearing_company;
            var clearing_company_erpid = header.clearing_company_erpid;
            var creat_team = header.creat_team;
            var create_user = header.insert_user
            var cost_center = creat_team
            var clearing_company_name = header.clearing_company_name;

            var servprov_gid = header.servprov_gid; //物流供应商
            var servprov_name = header.servprov_name; //物流供应商
            var wms_servprov = header.wms_servprov; //仓储供应商
            var wms_servprov_name = header.wms_servprov_name; //仓储供应商
            var customer = header.customer; //客户
            var reservation_number = header.reservation_number; //商务预留号
            var attribute1 = header.attribute1;
            var attribute2 = header.attribute2;
            var attribute3 = header.attribute3;
            if (_isNullOrEmpty(warehouse)) {
              throw '出库仓库不能为空'
            } else {
              var warehouse_split = warehouse.toString().split('-');
              var reservoir_area_check = warehouse_split[0];
              var warehouse_check = (warehouse_split.length > 1) ? warehouse_split[1] : null;

              var zone_select = $.queryService.select("location").eq("attribute5","仓库工厂").eq("attribute8", reservoir_area_check)
              if (warehouse_check) {
                zone_select.eq("attribute7", warehouse_check)
              }else {
                zone_select.isNull("attribute7")
              }
              var zone_basemodel = zone_select.eq("is_active","Y").isNotNull("attribute10").findAll("location_xid","attribute10");
              if (zone_basemodel.length <= 0) {
                throw '根据出库仓库[' + warehouse + ']的仓库代码['+ reservoir_area_check +']和库区代码['+ warehouse_check +']查询不到运输点，请先推送仓库地址同步接口'
              }else {
                zone = _isNullOrEmpty(zone_basemodel[0].attribute10) ? zone_basemodel[0].ATTRIBUTE10 : zone_basemodel[0].attribute10;
                if (_isNullOrEmpty(zone)) {
                  throw '根据出库仓库[' + warehouse + ']的仓库代码['+ reservoir_area_check +']和库区代码['+ warehouse_check +']查询到的运输点['+ zone_basemodel[0].location_xid +']未维护所属区域'
                }
              }
            }
            if (_isNullOrEmpty(insert_map.warehouse)) {
              insert_map.warehouse = warehouse;
            }else {
              insert_map.warehouse.replaceAll(warehouse,'');
              insert_map.warehouse.replaceAll('//','');
              insert_map.warehouse = _isNullOrEmpty(insert_map.warehouse) ? warehouse : (insert_map.warehouse +'/'+warehouse);
            }
            if (_isNullOrEmpty(insert_map.zone)) {
              insert_map.zone = zone;
            }else {
              // insert_map.zone.replaceAll(zone,'');
              // insert_map.zone.replaceAll('//','');
              // insert_map.zone = _isNullOrEmpty(insert_map.zone) ? zone : (insert_map.zone +'/'+zone);
            }

            if (!_isNullOrEmpty(agent_code)) {
              // LOCATION-ATTRIBUTE20=ERPID-ATTRIBUTE19=ERPCODE
              var serv_num = $.queryService.select("location").eq("attribute19",agent_code).eq("attribute5",'承运商').findAll();
              if (serv_num.size() <= 0) {
                throw '根据ERPCODE['+agent_code+']未找到供应商数据';
              }else if (serv_num.size() == 1) {
                header.servprov = serv_num[0].location_xid;
                header.servprov_gid = serv_num[0].location_gid;
                // header.servprov_name = wms_servprov_name;
                header.wms_servprov = serv_num[0].location_xid;
                // header.wms_servprov_name = serv_num[0].location_name;
              }else {
                //查询到多条数据，则循环找到第一个关联了账号的供应商
                var check_user_app_flag = false;
                for (var m = 0; m < serv_num.length; m++) {
                  var check_user_app_sql = "select count(1) as countt from user_appdata where value = '"+ serv_num[m].location_gid +"'"
                  logmsg("===========check_user_app_sql========" + check_user_app_sql)
                  var check_user_app = $.queryService.jdbcTemplate.queryForList(check_user_app_sql);
                  logmsg("===========check_user_app========" + check_user_app)
                  if (check_user_app[0].countt > 0) {
                    check_user_app_flag = true;
                    header.servprov = serv_num[m].location_xid;
                    header.servprov_gid = serv_num[m].location_gid;
                    // header.servprov_name = wms_servprov_name;
                    header.wms_servprov = serv_num[m].location_xid;
                    // header.wms_servprov_name = serv_num[m].location_name;
                    break;
                  }
                }
                if (!check_user_app_flag) {
                  header.servprov = serv_num[0].location_xid;
                  header.servprov_gid = serv_num[0].location_gid;
                  // header.servprov_name = wms_servprov_name;
                  header.wms_servprov = serv_num[0].location_xid;
                  // header.wms_servprov_name = serv_num[0].location_name;
                }
              }
            }
            if (!_isNullOrEmpty(header.servprov_gid)) {
              if (_isNullOrEmpty(insert_map.servprov_gid)) {
                insert_map.servprov = header.servprov;
                insert_map.servprov_gid = header.servprov_gid;
                insert_map.wms_servprov = header.wms_servprov;
              }
            }
            //汇总数据
            insert_map = createInsertGroupMapFunc(insert_map,bl,'bl');
            insert_map = createInsertGroupMapFunc(insert_map,pi,'pi');
            insert_map = createInsertGroupMapFunc(insert_map,type,'type');
            insert_map = createInsertGroupMapFunc(insert_map,partno,'partno');
            insert_map = createInsertGroupMapFunc(insert_map,containerno,'containerno');
            insert_map = createInsertGroupMapFunc(insert_map,sealno,'sealno');
            insert_map = createInsertGroupMapFunc(insert_map,truckno,'truckno');
            // insert_map = createInsertGroupMapFunc(insert_map,sealNo,'sealNo');
            insert_map = createInsertGroupMapFunc(insert_map,remark,'remark');
            insert_map = createInsertGroupMapFunc(insert_map,destlocation,'destlocation');
            insert_map = createInsertGroupMapFunc(insert_map,clearing_company,'clearing_company');
            insert_map = createInsertGroupMapFunc(insert_map,clearing_company_erpid,'clearing_company_erpid');
            insert_map = createInsertGroupMapFunc(insert_map,creat_team,'creat_team');
            insert_map = createInsertGroupMapFunc(insert_map,create_user,'create_user');
            insert_map = createInsertGroupMapFunc(insert_map,cost_center,'cost_center');
            insert_map = createInsertGroupMapFunc(insert_map,clearing_company_name,'clearing_company_name');
            insert_map = createInsertGroupMapFunc(insert_map,so,'so');

            if (_isNullOrEmpty(insert_map.power)) {
              insert_map.power = power;
            }
            if (_isNullOrEmpty(insert_map.qty)) {
              insert_map.qty = qty;
            }else {
              insert_map.qty = parseFloat(insert_map.qty) + (_isNullOrEmpty(qty) ? 0 : parseFloat(qty));
            }
            if (_isNullOrEmpty(insert_map.totalvol)) {
              insert_map.totalvol = totalvol;
            }else {
              insert_map.totalvol = parseFloat(insert_map.totalvol) + (_isNullOrEmpty(totalvol) ? 0 : parseFloat(totalvol));
            }
            if (_isNullOrEmpty(insert_map.tareweight)) {
              insert_map.tareweight = tareweight;
            }else {
              insert_map.tareweight = parseFloat(insert_map.tareweight) + (_isNullOrEmpty(tareweight) ? 0 : parseFloat(tareweight));
            }
            if (_isNullOrEmpty(insert_map.pkgs)) {
              insert_map.pkgs = pkgs;
            }else {
              insert_map.pkgs = parseFloat(insert_map.pkgs) + (_isNullOrEmpty(pkgs) ? 0 : parseFloat(pkgs));
            }
            if (_isNullOrEmpty(insert_map.gw)) {
              insert_map.gw = gw;
            }else {
              insert_map.gw = parseFloat(insert_map.gw) + (_isNullOrEmpty(gw) ? 0 : parseFloat(gw));
            }
            if (_isNullOrEmpty(insert_map.mea)) {
              insert_map.mea = mea;
            }else {
              insert_map.mea = parseFloat(insert_map.mea) + (_isNullOrEmpty(mea) ? 0 : parseFloat(mea));
            }
            insert_map.put('loadtime', loadtime);//header.loadtime;
            insert_map.put('leavetime', leavetime);//header.leavetime;
            insert_map.put('customer', customer);
            insert_map.put('reservation_number', reservation_number);
            insert_map.put('attribute1', attribute1);
            insert_map.put('attribute2', attribute2);
            insert_map.put('attribute3', attribute3);
          }
          //海外回单表
          if (lotLine_num.size() <= 0) {
            //数据来源仅为wms，则无需继续匹配，直接插表
            insert_map.put("data_source", "interface");
            $.queryService.insert("lw_pod_lotline", insert_map);
            var update_sql = "update tri_lw_pod_lotline set lot_eta = (case when leavetime is not null then leavetime+3 else null end) where id = '" + insert_map.id + "'"
            if (zone == 'JPN') {
              update_sql = "update tri_lw_pod_lotline set lot_eta = (case when leavetime is not null then leavetime+5 else null end) where id = '" + insert_map.id + "'"
            }
            logmsg("======update_sql===3====" + update_sql);
            $.queryService.jdbcTemplate.update(update_sql);
          }else {
            // 有历史数据，则判断是否更新
            // 1、新数据是否有供应商，无则不更新供应商字段，有则继续判断；
            // 2、新数据有供应商数据，判断原数据的仓储/物流供应商是否一致，一致则更新两个供应商，不一致则不更新；
            lotLine_num[0] = createLoadPortLineUpdateMap(lotLine_num[0],insert_map);
            // lotLine_num[0].put("lw_pod_lotline_check_id", lotLine_num_check_id);
            lotLine_num[0].put("zone", insert_map.zone);
            lotLine_num[0].put("data_source", "interface");
            $.queryService.update("lw_pod_lotline", lotLine_num[0]);
            var update_sql = "update tri_lw_pod_lotline set lot_eta = (case when leavetime is not null then leavetime+3 else null end) where id = '" + lotLine_num[0].id + "'"
            if (zone == 'JPN') {
              update_sql = "update tri_lw_pod_lotline set lot_eta = (case when leavetime is not null then leavetime+5 else null end) where id = '" + lotLine_num[0].id + "'"
            }
            logmsg("======update_sql===4====" + update_sql);
            $.queryService.jdbcTemplate.update(update_sql);
          }

          //装箱明细
          if (lotNo_num.size() <= 0) {
              //新增
              var shipment_loadbox_t = createLoadBoxInsertMap(insert_map);
              $.queryService.insert("shipment_loadbox", shipment_loadbox_t);
          } else {
              //更新
              for (var f = 0; f < lotNo_num.length; f++) {
                  lotNo_num[f] = createLoadBoxUpdateMap(lotNo_num[f], insert_map)
                  $.queryService.update("shipment_loadbox", lotNo_num[f]);
              }
          }
        }
      }
    } catch (e) {
      message+='第'+parseInt(i+1)+"条报错为:"+e
      update_flag=false
    }
    var task = $.newTaskContext('wmstotmsinterface_task')
    var args=[]
    args[0]=rows
    args[1]=message
    args[2]=update_list
    $.task(task, args)
    if(!common.isNullOrEmpty(message)){
        throw message
    }


    // request start:{header={containerno=54353, loadtime=2019/05/12 19:23:45, sealno=543, mea=6574, bl=43, remark=64, type=432, warehouse=3534, gw=654, pkgs=645, lotno=432, shipmentid=321, qty=423, leavetime=2019/05/12 19:23:45, totalvol=432, podno=654, pi=432, tareweight=543, destlocation=6475, truckno=5436, power=3543, partno=423}}
}
//触发后状态改为1
common.shipment_wms_api = function($, sourceDatas) {
    logmsg("=========================shipment_wms_api开始更新:");
    // logmsg("=========================shipment_wms_api开始更新:"+sourceDatas);
    // logmsg("=========================sourceDatas.length:"+sourceDatas.length);
    // logmsg("=========================sourceDatas[0].shipment_xid:"+sourceDatas[0].shipment_xid);
    // logmsg("=========================sourceDatas[1].shipment_xid):"+sourceDatas[1].shipment_xid);
    for (var i = 0; i < sourceDatas.length; i++) {
        var shipment_xid = sourceDatas[i].shipment_xid
        var s = $.queryService.select("otmtologwire").eq("shipment_xid", shipment_xid).findAll();
        s[0].put("otm", "1");
        $.queryService.update("otmtologwire", s[0], "otm")
    }
}
//loction发给OTM，触发后状态改为1，修改location
common.tmstootmapi_api = function($, sourceDatas) {
    logmsg("=======sourceDatas==" + sourceDatas)
    logmsg("==============tmstootmapi_api 开始更新:");
    // logmsg("=========================shipment_wms_api开始更新:"+sourceDatas);
    // logmsg("=========================sourceDatas.length:"+sourceDatas.length);
    // logmsg("=========================sourceDatas[0].shipment_xid:"+sourceDatas[0].shipment_xid);
    // logmsg("=========================sourceDatas[1].shipment_xid):"+sourceDatas[1].shipment_xid);
    for (var i = 0; i < sourceDatas.length; i++) {
        var locationid = sourceDatas[i].locationid
        var linkman = sourceDatas[i].linkman
        var tel = sourceDatas[i].tel
        var email = sourceDatas[i].email
        /*  $.queryService.createUpdate("location").eq("location_xid", locationid)
         .set("attribute2", linkman)
         .set("attribute3", tel)
         .set("attribute4", email).update();

         $.queryService.createUpdate("servprov").eq("servprov_xid", locationid)
         .set("attribute2", linkman)
         .set("attribute3", tel)
         .set("attribute4", email).update() */
        var s = $.queryService.select("location_tempQuery").eq("locationid", locationid).orderBy("id","DESC").findAll();
        s[0].put("location", "1");
        $.queryService.update("location_tempQuery", s[0], "location")
    }
}
//收到erp.location数据后，转码
common.base64_string = function(body) {
    var JSONObject = Java.type("com.alibaba.fastjson.JSON");
    var json = JSONObject.parse(body);
    var MD5Utils = Java.type("tools.MD5Utils");
    for (var o in json) {
        json[o] = MD5Utils.decoder(json[o]);
    }
    return json.toString();
}

actions.erplocation_action = function($, namespace, request, respones) {
    var rows = request.body.selectedRows
    for (var i = 0; i < rows.length; i++) {
        var locationid = rows[i].header.locationid
        var locationname = rows[i].header.locationname
        var erpid = rows[i].header.erpid
        var address = rows[i].header.address
        var country = rows[i].header.country
        var city = rows[i].header.city
        var provincecode = rows[i].header.provincecode
        // var linkman = rows[i].header.linkman
        // var tel = rows[i].header.tel
        // var email = rows[i].header.email
        var erp_code = rows[i].header.erp_code
        var location_type = rows[i].header.location_type
        location_type = _isNullOrEmpty(location_type) ? '承运商' : (location_type=='Y' ? '承运商' : '产品供应商')
        logmsg("=====locationid前======" + locationid)
        // var locationid1  = new java.lang.String(locationid.getBytes("GBK"), "UTF-8");
        // var locationid1 = encodeURIComponent(locationid)
        // var locationid2 = java.net.URLDecoder.decode(locationid1,"UTF-8")
        // var StrUtil = Java.type("StrUtil");
        // var locationid1 = StrUtil.gbkToUnicode(locationid);
        //   locationid1 = unicodeToUtf8(locationid1);
        //  logmsg("=====locationid后======"+locationid1)
		
		// 2023-11-14 gaoyang 增加供应商数据适配校验
        if (_isNullOrEmpty(locationid)) {
          if (location_type == '产品供应商') {
            locationid = erp_code;
          }else {
            throw '承运商简称不能为空'
          }
        }
        var locationCheck = $.queryService.select("location").eq("location_xid",locationid).findAll();
        if (location_type == '产品供应商') {
          if (locationCheck.length > 0 && locationCheck[0].attribute5 == '承运商') {
            locationid = locationid+erp_code
          }
        }else {
          if (locationCheck.length > 0 && locationCheck[0].attribute5 == '产品供应商') {
            var location_hash2 = common.hashMap();
            location_hash2.put("locationid", locationCheck[0].location_xid+locationCheck[0].province_code);
            location_hash2.put("locationname", locationCheck[0].location_name);
            location_hash2.put("erpid", locationCheck[0].attribute20);
            location_hash2.put("address", locationCheck[0].description);
            location_hash2.put("country", locationCheck[0].country_code3_gid);
            location_hash2.put("city", locationCheck[0].city);
            location_hash2.put("provincecode", locationCheck[0].province_code);
            location_hash2.put("location_type", '产品供应商');
            location_hash2.put("erp_code", locationCheck[0].attribute19);
            $.queryService.insert("location_temp", location_hash2);
          }
        }
        //a、根据locationid查询是否存在非供应商、承运商的数据，有则更改locationid为locationid+erpid
        var checkLocationSql1 = "select * from location where location_xid = upper('"+ locationid +"') and attribute5 <> '产品供应商' and attribute5 <> '承运商'";
        var checkLocationList1 = $.queryService.jdbcTemplate.queryForList(checkLocationSql1);
        if (checkLocationList1.length > 0) {
            locationid = locationid+erp_code;
            //b、根据新locationid查询location表，判断当前location_type和数据库是否不一致，不一致则再次更新locationidid
            var checkLocationSql2 = "select * from location where location_xid = upper('"+ locationid + "')";
            var checkLocationList2 = $.queryService.jdbcTemplate.queryForList(checkLocationSql2);
            if (checkLocationList2.length > 0 && checkLocationList2[0].attribute5 == '承运商') {
                if (location_type == '产品供应商') {
                    locationid = locationid+provincecode
                }
            }else if (checkLocationList2.length > 0 && checkLocationList2[0].attribute5 == '产品供应商') {
                if (location_type == '承运商') {
                    locationid = locationid+provincecode
                }
            }
        } 
        var location_hash = common.hashMap();
        location_hash.put("locationid", locationid);
        location_hash.put("locationname", locationname);
        location_hash.put("erpid", erpid);
        location_hash.put("address", address);
        location_hash.put("country", country);
        location_hash.put("city", city);
        location_hash.put("provincecode", provincecode);
        location_hash.put("location_type", location_type);
        // location_hash.put("linkman",linkman);
        // location_hash.put("tel",tel);
        // location_hash.put("email",email);
        location_hash.put("erp_code", erp_code);
        $.queryService.insert("location_temp", location_hash);
    }
}
//pod驳回
actions.erptms_action = function($, namespace, request, respones) {
    logmsg("=========================erptms_action:");
    // logmsg("=========================shipment_wms_api开始更新:"+sourceDatas);
    // logmsg("=========================sourceDatas.length:"+sourceDatas.length);
    // logmsg("=========================sourceDatas[0].shipment_xid:"+sourceDatas[0].shipment_xid);
    // logmsg("=========================sourceDatas[1].shipment_xid):"+sourceDatas[1].shipment_xid);
    var rows = request.body.selectedRows
    for (var i = 0; i < rows.length; i++) {
        var podno = rows[i].header.podno
        var reason = rows[i].header.backup1
        var return_user = rows[i].header.return_user
        var shipment_gid_data = $.queryService.select("lw_pod").eq("pod_no", podno).findAll()
        logmsg("=========================erptms_action:reason:" + reason);
        if (shipment_gid_data.length > 0) {
            var insert_user = shipment_gid_data[0].insert_user
            //自提无运单号
            var shipment_xid = isNullOrEmpWmsapi(shipment_gid_data[0].shipment_gid) ? '' : shipment_gid_data[0].shipment_gid.substr(6)
            // var shipment_xid = shipment_gid_data[0].shipment_gid.substr(6)
        } else {
            throw ("POD NO:" + podno + " cannot find")
        }

        var email_data = $.queryService.select("basemodel").eq("sou1", insert_user).eq("query_type", "user_email").findAll()

        if (email_data.length > 0) {
            logmsg("=========================1:");
            var email = email_data[0].des
            //lw_pod标为被驳回，使得erp查不出来
            $.queryService.createUpdate("lw_pod").eq("pod_no", podno)
                .set("erp_status", "被驳回")
                .set("return_user", return_user)
                .set("reason", reason).update()
            logmsg("=========================2:");
            //插入新表，用来发邮件
            var erptotms = common.hashMap();
            erptotms.put("podno", podno);
            erptotms.put("shipmentid", shipment_xid);
            erptotms.put("return_user", return_user);
            erptotms.put("backup1", reason);
            erptotms.put("insert_user", email);
            $.queryService.insert("erptotmsmodel", erptotms);
            logmsg("=========================3:");
        } else {
            throw ("Master Data Error：Cannot find email address of the user:" + insert_user)
        }
    }
    var erptotms_data = $.queryService.functionSelect("erptotmsmodel").group("insert_user", true).findAll()
    if (erptotms_data.size() > 0) {
        for (var i = 0; i < erptotms_data.size(); i++) {
            var email = erptotms_data[i].insert_user
            var erppod_data = $.queryService.select("erptotmsmodel").eq("insert_user", email).findAll()
            logmsg("=========================4:");
            logmsg("=============开始");
            $.getSpringBean("AdapterProtocolService").outputEmail("", "trina_email_podshipment", erppod_data, email)
            logmsg("=========================5:");
            logmsg("=============结束")
        }
    }
    //删除临时表
    $.queryService.delete("erptotmsmodel").execute()
}

function isNullOrEmpWmsapi(data) {
    if (data == null || data == undefined || data == '') {
        return true;
    } else {
        return false;
    }
}

function createLoadBoxInsertMap(header) {
    var map = common.hashMap();
    // var tms_warehouse = warehouse_num[0].des
    var lotNo = header.lotno;
    var wmsno = header.pod_no;
    var tms_warehouse = header.warehouse
    var bl = header.bl;
    var pi = header.pi;
    logmsg("-------------pi-------" + pi)
    var type = header.type;
    var power_s = header.power;
    var power = power_s;
    var qty = header.qty;
    var partno = header.partno;
    var totalvol = header.totalvol;
    var containerNo = header.containerno;
    var sealNo = header.sealno;
    var tareweight = header.tareweight;
    var truckno = header.truckno;
    var loadtime = header.loadtime;
    var leavetime = header.leavetime;
    var pkgs = header.pkgs;
    var gw = header.gw;
    var mea = header.mea;
    var remark = header.remark;
    var destlocation = header.destlocation;
    var clearing_company = header.clearing_company;
    var clearing_company_erpid = header.clearing_company_erpid;
    var creat_team = header.creat_team;
    var create_user = header.insert_user
    var cost_center = creat_team
    var clearing_company_name = header.clearing_company_name;
    var so = header.so;
    var so_line = header.so_line;
    var bill_type = header.bill_type; //bill_type
    var customer = header.customer;
    var reservation_number = header.reservation_number;
    var attribute1 = header.attribute1;
    var attribute2 = header.attribute2;
    var attribute3 = header.attribute3;
    map.put("truckno", truckno);
    map.put("podno", wmsno);
    map.put("bl", bl);
    map.put("lotno", lotNo);
    map.put("pi", pi);
    map.put("type", type);
    map.put("power", power);
    map.put("qty", qty);
    map.put("partno", partno);
    map.put("totalvol", totalvol);
    map.put("warehouse", tms_warehouse);
    map.put("containerno", containerNo);
    map.put("sealno", sealNo);
    map.put("tareweight", tareweight);
    map.put("loadtime", loadtime);
    map.put("leavetime", leavetime);
    map.put("pkgs", pkgs);
    map.put("gw", gw);
    map.put("mea", mea);
    map.put("remark", remark);
    map.put("destlocation", destlocation);
    map.put("clearing_company", clearing_company);
    map.put("clearing_company_erpid", clearing_company_erpid);
    map.put("clearing_company_name", clearing_company_name);
    map.put("creat_team", cost_center);
    map.put("so", so);
    map.put("so_line", so_line);
    map.put("bill_type", bill_type);
    map.put("create_user", create_user);
    // var shipmentid_num = $.queryService.select("shipment").eq("shipment_xid", shipmentid).findAll();
    // var parcel_zone = shipmentid_num[0].parcel_zone
    // map.put("parcel_zone", parcel_zone);
    // logmsg("====================parcel_zone=" + parcel_zone)
    map.put("parcel_zone", "");
    map.put("customer", customer);
    map.put("reservation_number", reservation_number);
    map.put("attribute1", attribute1);
    map.put("attribute2", attribute2);
    map.put("attribute3", attribute3);
    return map;
}
function createLoadBoxUpdateMap(lotNo_num,header) {
    // var tms_warehouse = warehouse_num[0].des
    var lotNo = header.lotno;
    var wmsno = header.pod_no;
    var tms_warehouse = header.warehouse
    var bl = header.bl;
    var pi = header.pi;
    logmsg("-------------pi-------" + pi)
    var type = header.type;
    var power_s = header.power;
    var power = power_s;
    var qty = header.qty;
    var partno = header.partno;
    var totalvol = header.totalvol;
    var containerNo = header.containerno;
    var sealNo = header.sealno;
    var tareweight = header.tareweight;
    var truckno = header.truckno;
    var loadtime = header.loadtime;
    var leavetime = header.leavetime;
    var pkgs = header.pkgs;
    var gw = header.gw;
    var mea = header.mea;
    var remark = header.remark;
    var destlocation = header.destlocation;
    var clearing_company = header.clearing_company;
    var clearing_company_erpid = header.clearing_company_erpid;
    var creat_team = header.creat_team;
    var create_user = header.insert_user
    var cost_center = creat_team
    var clearing_company_name = header.clearing_company_name;
    var so = header.so;
    var so_line = header.so_line;
    var bill_type = header.bill_type; //bill_type

    lotNo_num.put("truckno", truckno);
    lotNo_num.put("podno", wmsno);
    lotNo_num.put("bl", bl);
    lotNo_num.put("lotno", lotNo);
    lotNo_num.put("pi", pi);
    lotNo_num.put("type", type);
    lotNo_num.put("power", power);
    lotNo_num.put("qty", qty);
    lotNo_num.put("partno", partno);
    lotNo_num.put("totalvol", totalvol);
    lotNo_num.put("warehouse", tms_warehouse);
    lotNo_num.put("containerno", containerNo);
    lotNo_num.put("sealno", sealNo);
    lotNo_num.put("tareweight", tareweight);
    lotNo_num.put("loadtime", loadtime);
    lotNo_num.put("leavetime", leavetime);
    lotNo_num.put("pkgs", pkgs);
    lotNo_num.put("gw", gw);
    lotNo_num.put("mea", mea);
    lotNo_num.put("remark", remark);
    lotNo_num.put("destlocation", destlocation);
    lotNo_num.put("clearing_company", clearing_company);
    lotNo_num.put("clearing_company_erpid", clearing_company_erpid);
    lotNo_num.put("clearing_company_name", clearing_company_name);
    lotNo_num.put("creat_team", cost_center);
    lotNo_num.put("so", so);
    lotNo_num.put("so_line", so_line);
    lotNo_num.put("bill_type", bill_type);
    lotNo_num.put("create_user", create_user);
    // var shipmentid_num = $.queryService.select("shipment").eq("shipment_xid", shipmentid).findAll();
    // var parcel_zone = shipmentid_num[0].parcel_zone
    // lotNo_num.put("parcel_zone", parcel_zone);
    // logmsg("====================parcel_zone=" + parcel_zone);
    lotNo_num.put("parcel_zone", "");
    return lotNo_num;
}
function createLoadLineInsertMap(header) {
    var map = common.hashMap();
    // var tms_warehouse = warehouse_num[0].des
    var lotNo = header.lotno;
    var wmsno = header.podno;
    var tms_warehouse = header.warehouse
    var bl = header.bl;
    var pi = header.pi;
    logmsg("-------------pi-------" + pi)
    var type = header.type;
    var power_s = header.power;
    var power = power_s;
    var qty = header.qty;
    var partno = header.partno;
    var totalvol = header.totalvol;
    var containerNo = header.containerno;
    var sealNo = header.sealno;
    var tareweight = header.tareweight;
    var truckno = header.truckno;
    var loadtime = header.loadtime;
    var leavetime = header.leavetime;
    var pkgs = header.pkgs;
    var gw = header.gw;
    var mea = header.mea;
    var remark = header.remark;
    var destlocation = header.destlocation;
    var clearing_company = header.clearing_company;
    var clearing_company_erpid = header.clearing_company_erpid;
    var creat_team = header.creat_team;
    var create_user = header.insert_user
    var cost_center = creat_team
    var clearing_company_name = header.clearing_company_name;
    var so = header.so;
    var so_line = header.so_line;
    var servprov = header.servprov; //物流供应商
    var servprov_gid = header.servprov_gid; //物流供应商
    var servprov_name = header.servprov_name; //物流供应商
    var wms_servprov = header.wms_servprov; //仓储供应商
    var wms_servprov_name = header.wms_servprov_name; //仓储供应商
    var bill_type = header.bill_type; //bill_type
    var zone = header.zone; //zone

    map.put("truckno", truckno);
    map.put("pod_no", wmsno);
    map.put("bl", bl);
    map.put("lotno", lotNo);
    map.put("pi", pi);
    map.put("type", type);
    map.put("power", power);
    map.put("qty", qty);
    map.put("item_number", qty);
    map.put("partno", partno);
    map.put("totalvol", totalvol);
    map.put("warehouse", tms_warehouse);
    map.put("containerno", containerNo);
    map.put("sealno", sealNo);
    map.put("tareweight", tareweight);
    map.put("loadtime", loadtime);
    map.put("leavetime", leavetime);
    map.put("pkgs", pkgs);
    map.put("gw", gw);
    map.put("mea", mea);
    map.put("remark", remark);
    map.put("destlocation", destlocation);
    map.put("clearing_company", clearing_company);
    map.put("clearing_company_erpid", clearing_company_erpid);
    map.put("clearing_company_name", clearing_company_name);
    map.put("creat_team", cost_center);
    map.put("so", so);
    map.put("so_line", so_line);
    map.put("bill_type", bill_type);
    map.put("create_user", create_user);
    // var shipmentid_num = $.queryService.select("shipment").eq("shipment_xid", shipmentid).findAll();
    // var parcel_zone = shipmentid_num[0].parcel_zone
    // map.put("parcel_zone", parcel_zone);
    // logmsg("====================parcel_zone=" + parcel_zone)
    map.put("parcel_zone", "");
    map.put("servprov", servprov);
    map.put("servprov_gid", servprov_gid);
    map.put("servprov_name", servprov_name);
    map.put("wms_servprov", wms_servprov);
    map.put("wms_servprov_name", wms_servprov_name);
    map.put("zone", zone);
    return map;
}
function createLoadLineUpdateMap(lotLine_num,header) {
    // var tms_warehouse = warehouse_num[0].des
    var lotNo = header.lotno;
    var wmsno = header.podno;
    var tms_warehouse = header.warehouse
    var bl = header.bl;
    var pi = header.pi;
    logmsg("-------------pi-------" + pi)
    var type = header.type;
    var power_s = header.power;
    var power = power_s;
    var qty = header.qty;
    var partno = header.partno;
    var totalvol = header.totalvol;
    var containerNo = header.containerno;
    var sealNo = header.sealno;
    var tareweight = header.tareweight;
    var truckno = header.truckno;
    var loadtime = header.loadtime;
    var leavetime = header.leavetime;
    var pkgs = header.pkgs;
    var gw = header.gw;
    var mea = header.mea;
    var remark = header.remark;
    var destlocation = header.destlocation;
    var clearing_company = header.clearing_company;
    var clearing_company_erpid = header.clearing_company_erpid;
    var creat_team = header.creat_team;
    var create_user = header.insert_user
    var cost_center = creat_team
    var clearing_company_name = header.clearing_company_name;
    var so = header.so;
    var so_line = header.so_line;
    var servprov = header.servprov; //物流供应商
    var servprov_gid = header.servprov_gid; //物流供应商
    var servprov_name = header.servprov_name; //物流供应商
    var wms_servprov = header.wms_servprov; //仓储供应商
    var wms_servprov_name = header.wms_servprov_name; //仓储供应商
    var bill_type = header.bill_type; //bill_type
    var zone = header.zone; //zone
    var customer = header.customer;
    var reservation_number = header.reservation_number;
    var attribute1 = header.attribute1;
    var attribute2 = header.attribute2;
    var attribute3 = header.attribute3;
    lotLine_num.put("truckno", truckno);
    lotLine_num.put("pod_no", wmsno);
    lotLine_num.put("bl", bl);
    lotLine_num.put("lotno", lotNo);
    lotLine_num.put("pi", pi);
    lotLine_num.put("type", type);
    lotLine_num.put("power", power);
    lotLine_num.put("qty", qty);
    lotLine_num.put("item_number", qty);
    lotLine_num.put("partno", partno);
    lotLine_num.put("totalvol", totalvol);
    lotLine_num.put("warehouse", tms_warehouse);
    lotLine_num.put("containerno", containerNo);
    lotLine_num.put("sealno", sealNo);
    lotLine_num.put("tareweight", tareweight);
    lotLine_num.put("loadtime", loadtime);
    lotLine_num.put("leavetime", leavetime);
    lotLine_num.put("pkgs", pkgs);
    lotLine_num.put("gw", gw);
    lotLine_num.put("mea", mea);
    lotLine_num.put("remark", remark);
    lotLine_num.put("destlocation", destlocation);
    lotLine_num.put("clearing_company", clearing_company);
    lotLine_num.put("clearing_company_erpid", clearing_company_erpid);
    lotLine_num.put("clearing_company_name", clearing_company_name);
    lotLine_num.put("creat_team", cost_center);
    lotLine_num.put("so", so);
    lotLine_num.put("so_line", so_line);
    lotLine_num.put("bill_type", bill_type);
    lotLine_num.put("create_user", create_user);
    // var shipmentid_num = $.queryService.select("shipment").eq("shipment_xid", shipmentid).findAll();
    // var parcel_zone = shipmentid_num[0].parcel_zone
    // lotLine_num.put("parcel_zone", parcel_zone);
    // logmsg("====================parcel_zone=" + parcel_zone);
    lotLine_num.put("parcel_zone", "");
    lotLine_num.put("servprov", servprov);
    lotLine_num.put("servprov_gid", servprov_gid);
    lotLine_num.put("servprov_name", servprov_name);
    lotLine_num.put("wms_servprov", wms_servprov);
    lotLine_num.put("wms_servprov_name", wms_servprov_name);
    lotLine_num.put("zone", zone);
    lotLine_num.put("customer", customer);
    lotLine_num.put("reservation_number", reservation_number);
    lotLine_num.put("attribute1", attribute1);
    lotLine_num.put("attribute2", attribute2);
    lotLine_num.put("attribute3", attribute3);
    return lotLine_num;
}
function createLoadPortLineUpdateMap(lotLine_num,header) {
    var lotNo = header.lotno;
    var wmsno = header.pod_no;
    var tms_warehouse = header.warehouse
    var bl = header.bl;
    var pi = header.pi;
    logmsg("-------------pi-------" + pi)
    var type = header.type;
    var power_s = header.power;
    var power = power_s;
    var qty = header.qty;
    var partno = header.partno;
    var totalvol = header.totalvol;
    var containerNo = header.containerno;
    var sealNo = header.sealno;
    var tareweight = header.tareweight;
    var truckno = header.truckno;
    var loadtime = header.loadtime;
    var leavetime = header.leavetime;
    var pkgs = header.pkgs;
    var gw = header.gw;
    var mea = header.mea;
    var remark = header.remark;
    var destlocation = header.destlocation;
    var clearing_company = header.clearing_company;
    var clearing_company_erpid = header.clearing_company_erpid;
    var creat_team = header.creat_team;
    var create_user = header.insert_user
    var cost_center = creat_team
    var clearing_company_name = header.clearing_company_name;
    var so = header.so;
    var so_line = header.so_line;
    var servprov = header.servprov; //物流供应商
    var servprov_gid = header.servprov_gid; //物流供应商
    var servprov_name = header.servprov_name; //物流供应商
    var wms_servprov = header.wms_servprov; //仓储供应商
    var wms_servprov_name = header.wms_servprov_name; //仓储供应商
    var bill_type = header.bill_type; //bill_type
    var zone = header.zone; //zone

    lotLine_num.put("truckno", truckno);
    lotLine_num.put("pod_no", wmsno);
    lotLine_num.put("bl", bl);
    lotLine_num.put("lotno", lotNo);
    lotLine_num.put("pi", pi);
    lotLine_num.put("type", type);
    lotLine_num.put("power", power);
    lotLine_num.put("qty", qty);
    lotLine_num.put("item_number", qty);
    lotLine_num.put("partno", partno);
    lotLine_num.put("totalvol", totalvol);
    lotLine_num.put("warehouse", tms_warehouse);
    lotLine_num.put("containerno", containerNo);
    lotLine_num.put("sealno", sealNo);
    lotLine_num.put("tareweight", tareweight);
    lotLine_num.put("loadtime", loadtime);
    lotLine_num.put("leavetime", leavetime);
    lotLine_num.put("pkgs", pkgs);
    lotLine_num.put("gw", gw);
    lotLine_num.put("mea", mea);
    lotLine_num.put("remark", remark);
    lotLine_num.put("destlocation", destlocation);
    lotLine_num.put("clearing_company", clearing_company);
    lotLine_num.put("clearing_company_erpid", clearing_company_erpid);
    lotLine_num.put("clearing_company_name", clearing_company_name);
    lotLine_num.put("creat_team", cost_center);
    lotLine_num.put("so", so);
    lotLine_num.put("so_line", so_line);
    lotLine_num.put("bill_type", bill_type);
    lotLine_num.put("create_user", create_user);
    lotLine_num.put("parcel_zone", "");

    if (!_isNullOrEmpty(header.servprov_gid)) {
        if (lotLine_num.servprov == lotLine_num.wms_servprov) {
            lotLine_num.put("servprov", servprov);
            lotLine_num.put("servprov_gid", servprov_gid);
            lotLine_num.put("servprov_name", servprov_name);
            lotLine_num.put("wms_servprov", wms_servprov);
            lotLine_num.put("wms_servprov_name", wms_servprov_name);
        }
    }

    lotLine_num.put("zone", zone);
    return lotLine_num;
}

function createInsertGroupMapFunc(insert_map,ziduan,ziduanming) {
  var ss = insert_map.get(ziduanming);
  if (_isNullOrEmpty(insert_map.get(ziduanming))) {
    insert_map.put(ziduanming,ziduan);
  }else {
    var check_ss_list = ss.split('/');
    var flag = false;
    for (var kk = 0; kk < check_ss_list.length; kk++) {
      if (check_ss_list[kk] == ziduan) {
        flag = true;
        break;
      }
    }
    if (!flag) {
      insert_map.put(ziduanming, (ss + '/' + ziduan));
    }
  }
  return insert_map;
}
