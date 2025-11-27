function logmsg(msg) {
    common.getLogger("wms_interface.js").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
var Document = Java.type("logwire.web.service.document.Document");
/*wms组件出库结果接口*/
actions.wmstms_action = function($, namespace, request, respones) {
    logmsg("====wms装车计划接口==开始===")
    var rows = request.body.selectedRows
    logmsg("===进来的参数===" + common.toJson(rows))
    if (rows.length <= 0) {
        throw '无请求数据，请检查'
    }
    logmsg("====rows[0]===" + rows[0])
    logmsg("====rows[0]的值为===" + rows[0].body)
    //1、插入到shipment_loadbox
    var message=''
    var update_list=common.arrayList()
    // 2023-08-24 海外POD改造，将数据按podno、lotno、soLine汇总
    var overSeaGroupMap = common.hashMap();
    var inlandInsertAllDataList = common.arrayList();
    for (var i = 0; i < request.body.selectedRows.length; i++) {
        var bill_type = request.body.selectedRows[i].header.bill_type;
        var shipment_no = request.body.selectedRows[i].header.shipment_no;
        var reservoir_area = request.body.selectedRows[i].header.reservoir_area;
        var warehouse_s = request.body.selectedRows[i].header.warehouse;
        var wms_unique_id = request.body.selectedRows[i].header.wms_unique_id;
        var execute_bu = request.body.selectedRows[i].header.execute_bu;
        logmsg("====execute_bu==1===" + execute_bu)
        execute_bu = (execute_bu=='MMBU') ? 'MMBU' : 'CMBU';
        logmsg("====execute_bu==2===" + execute_bu)
        logmsg("====bill_type==" + bill_type + "===")
        var update_flag=true
        try {
            if (bill_type == 'OTM') {
                var lot_no = request.body.selectedRows[i].header.lot_no;
                var pod_no = request.body.selectedRows[i].header.pod_no;
                var reservation_number = request.body.selectedRows[i].header.reservation_number;
                logmsg("====reservation_number===" + reservation_number)

                // 增加国内全量出库数据记录，先删除数据，构造批量插表数据
                //$.queryService.delete("shipment_loadbox_otm").eq("podno",wmsno).execute();
                var lotNo_num;
                if(common.isNullOrEmpty(wms_unique_id)){
                    lotNo_num = $.queryService.select("tm_shipment_loadbox").eq("lot_no", lot_no).eq("pod_no", pod_no).eq("reservation_number",reservation_number).findAll()
                }else{
                    lotNo_num = $.queryService.select("tm_shipment_loadbox").eq("wms_unique_id", wms_unique_id).findAll()
                }
                logmsg("====lotNo_num长度为===" + lotNo_num.size())
                if (lotNo_num.size() == 0) {
                    var warehouse = warehouse_s.split("-")[1]
                    logmsg("====仓库为=" + warehouse)

                    /*var warehouse_num_sql = "select location_xid as des from tri_md_location where attribute7 = '"+ warehouse +"'";
                    var warehouse_num = $.queryService.jdbcTemplate.queryForList(warehouse_num_sql);*/
                    var warehouse_num= $.queryService.select("md_location").eq("code",warehouse).findAll("name")
                    var shipment_num = $.queryService.select("tm_shipment")
                        .eq("shipment_no", shipment_no)
                        .findAll();
                    logmsg("====查到的运单长度为" + shipment_num.size())
                    if (shipment_num.size() < 1) {
                        throw "运单号：" + shipment_no + "在TMS中不存在"
                    }
                    if (warehouse_num.size() > 0) {
                        var tms_warehouse = warehouse_num[0].name
                        var pod_no = request.body.selectedRows[i].header.pod_no;
                        var bl_no = request.body.selectedRows[i].header.bl_no;

                        var pi_number = request.body.selectedRows[i].header.pi_number;
                        var type = request.body.selectedRows[i].header.type;
                        var power_s = request.body.selectedRows[i].header.power;
                        var power = power_s;
                        var qty = request.body.selectedRows[i].header.qty;
                        var part_no = request.body.selectedRows[i].header.part_no;
                        var total_vol = request.body.selectedRows[i].header.total_vol;
                        var container_no = request.body.selectedRows[i].header.container_no;
                        var seal_no = request.body.selectedRows[i].header.seal_no;
                        var tare_weight = request.body.selectedRows[i].header.tare_weight;
                        var truck_no = request.body.selectedRows[i].header.truck_no;
                        var load_start_time = request.body.selectedRows[i].header.load_start_time;
                        var leave_time = request.body.selectedRows[i].header.leave_time;
                        var pkgs = request.body.selectedRows[i].header.pkgs;
                        var gw = request.body.selectedRows[i].header.gw;
                        var volume = request.body.selectedRows[i].header.volume;
                        var remark = request.body.selectedRows[i].header.remark;
                        var dest_location_name = request.body.selectedRows[i].header.dest_location_name;
                        var clearing_company = request.body.selectedRows[i].header.clearing_company;
                        var clearing_company_erpid = request.body.selectedRows[i].header.clearing_company_erpid;
                        var creat_team = request.body.selectedRows[i].header.creat_team;
                        var create_user = request.body.selectedRows[i].header.insert_user
                        var customer = request.body.selectedRows[i].header.customer
                        var reservation_number = request.body.selectedRows[i].header.reservation_number

                        logmsg("----creat_team-------" + creat_team)
                        var cost_center = creat_team
                        logmsg("----cost_center-------" + cost_center)
                        var clearing_company_name = request.body.selectedRows[i].header.clearing_company_name;
                        var so = request.body.selectedRows[i].header.so;
                        var so_line = request.body.selectedRows[i].header.so_line;

                        var shipment_loadbox_t = common.hashMap();
                        shipment_loadbox_t.put("shipment_no", shipment_no);
                        shipment_loadbox_t.put("truck_no", "");
                        shipment_loadbox_t.put("pod_no", pod_no);
                        shipment_loadbox_t.put("bl_no", bl_no);
                        shipment_loadbox_t.put("lot_no", lot_no);
                        shipment_loadbox_t.put("pi_number", pi_number);
                        shipment_loadbox_t.put("type", type);
                        shipment_loadbox_t.put("power", power);
                        shipment_loadbox_t.put("qty", qty);
                        shipment_loadbox_t.put("part_no", part_no);
                        shipment_loadbox_t.put("total_vol", total_vol);
                        shipment_loadbox_t.put("warehouse", tms_warehouse);
                        shipment_loadbox_t.put("container_no", container_no);
                        shipment_loadbox_t.put("seal_no", seal_no);
                        shipment_loadbox_t.put("tare_weight", tare_weight);
                        shipment_loadbox_t.put("load_start_time", load_start_time);
                        shipment_loadbox_t.put("leave_time", leave_time);
                        shipment_loadbox_t.put("pkgs", pkgs);
                        shipment_loadbox_t.put("gw", gw);
                        shipment_loadbox_t.put("volume", volume);
                        shipment_loadbox_t.put("remark", remark);
                        shipment_loadbox_t.put("dest_location_name", dest_location_name);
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
                        shipment_loadbox_t.put("wms_unique_id", wms_unique_id);
                        shipment_loadbox_t.put("execute_bu", execute_bu);

                        var order_type = shipment_num[0].order_type
                        shipment_loadbox_t.put("parcel_zone", order_type);
                        $.queryService.insert("tm_shipment_loadbox", shipment_loadbox_t);

                        // 更新shipment

                        logmsg("====================运单号为" + shipment_no)
                        container_no=common.isNullOrEmpty(container_no)?"":container_no
                        seal_no=common.isNullOrEmpty(seal_no)?"":seal_no
                        type=common.isNullOrEmpty(type)?"":type
                        truck_no=common.isNullOrEmpty(truck_no)?"":truck_no
                        total_vol=common.isNullOrEmpty(total_vol)?0:parseFloat(total_vol)
                        pkgs=common.isNullOrEmpty(pkgs)?0:parseInt(pkgs)
                        qty=common.isNullOrEmpty(qty)?0:parseFloat(qty)
                        var total_outbound_power = 0;
                        var total_outbound_pallets = 0;
                        var total_outbound_qty = 0;
                        var load_list=$.queryService.select("tm_shipment_loadbox").eq("shipment_no",shipment_no).findAll()
                        logmsg("====================查询到的数据为" + common.toJson(load_list))
                        if (load_list.length){
                            var containerno_set = new java.util.HashSet()
                            var sealno_set = new java.util.HashSet()
                            var truckno_set = new java.util.HashSet()
                            var type_set = new java.util.HashSet()
                            if (load_list.length){
                                load_list.forEach(function (load) {
                                    if (!common.isNullOrEmpty(load.container_no)){
                                        containerno_set.add(load.container_no)
                                    }
                                    if (!common.isNullOrEmpty(load.seal_no)){
                                        sealno_set.add(load.seal_no)
                                    }
                                    if (!common.isNullOrEmpty(load.truck_no)){
                                        truckno_set.add(load.truck_no)
                                    }
                                    if (!common.isNullOrEmpty(load.type)){
                                        type_set.add(load.type)
                                    }
                                    // if (load.wms_unique_id != wms_unique_id || load.lot_no!=lot_no || load.pod_no!=pod_no || load.reservation_number != reservation_number){
                                    //     total_vol+=parseFloat(load.total_vol)
                                    //     pkgs+=parseInt(load.pkgs)
                                    //     qty+=parseFloat(load.qty)
                                    // }
                                    total_outbound_power+=parseFloat(load.total_vol)
                                    total_outbound_pallets+=parseInt(load.pkgs)
                                    total_outbound_qty+=parseFloat(load.qty)
                                })
                                containerno_set.add(container_no)
                                sealno_set.add(seal_no)
                                truckno_set.add(truck_no)
                                type_set.add(type)
                            }
                            //container_no=containerno_set.toString().replace("[","").replace("]","").replaceAll(",","/")
                            //seal_no=sealno_set.toString().replace("[","").replace("]","").replaceAll(",","/")
                            //truck_no=truckno_set.toString().replace("[","").replace("]","").replaceAll(",","/")
                            type=type_set.toString().replace("[","").replace("]","").replaceAll(",",";")
                        }
                        //更新车牌号时更新对应的订单
                        var shipment_id_list_all=common.arrayList()
                        shipment_id_list_all.add(shipment_num[0].id)
                        try {
                            common.update_or_truck_no($,shipment_id_list_all,truck_no)
                        } catch (e) {
                            logmsg("===调用更新订单车牌号报错")
                        }
                        var all_shipment_no_list=common.get_other_lane_shipment_no($,shipment_no)
                        all_shipment_no_list.add(shipment_no)
                        if(load_list.size()>0){
                            $.queryService.createUpdate("tm_shipment")
                                .in("shipment_no",all_shipment_no_list)
                                .set("container_no",container_no)
                                .set("seal_no",seal_no)
                                .set("total_outbound_power",total_outbound_power)
                                .set("total_outbound_pallets",total_outbound_pallets)
                                .set("total_outbound_qty",total_outbound_qty)
                                // .set("item_goods",type)
                                .set("truck_no",truck_no)
                                .update();
                        }else{
                            $.queryService.createUpdate("tm_shipment")
                                .in("shipment_no",all_shipment_no_list)
                                .set("container_no",container_no)
                                .set("seal_no",seal_no)
                                .set("total_outbound_power",total_outbound_power)
                                .set("total_outbound_pallets",total_outbound_pallets)
                                .set("total_outbound_qty",total_outbound_qty)
                                // .set("item_goods",type)
                                .set("truck_no",truck_no)
                                .update();
                        }

                        logmsg("====================更新啦")
                        //2、修改lw_pod
                        if (common.isNullOrEmpty(shipment_num[0].carrier) && (shipment_num[0].inco_term == 'FOB')) {
                            throw '运单'+shipment_no+'承运商为空，请先联系物流选择承运商'
                        }
                        var source_location_name = shipment_num[0].source_location_name
                        var dest_location_name = shipment_num[0].dest_location_name
                        var servprov_name = shipment_num[0].carrier
                        var carrier_id = shipment_num[0].carrier_id
                        //更新完费率后备用
                        var lw_insert_user = shipment_num[0].insert_user
                        var podno_num;
                        //pod表不以唯一标识字段作为唯一性校验，直接使用pod字段
                        // if(common.isNullOrEmpty(wms_unique_id)){
                        //     podno_num = $.queryService.select("tm_lw_pod").eq("pod_no", pod_no).findAll();
                        // }else{
                        //     podno_num = $.queryService.select("tm_lw_pod").eq("wms_unique_id", wms_unique_id).findAll();
                        // }
                        podno_num = $.queryService.select("tm_lw_pod").eq("pod_no", pod_no).findAll();
                        logmsg("========查询的pod数量为============"+podno_num.size())
                        if (podno_num.size() == 0) {
                            var lw_pod_t = common.hashMap();
                            lw_pod_t.put("pod_no", pod_no);
                            lw_pod_t.put("shipment_no", shipment_no);
                            lw_pod_t.put("shipment_id", shipment_num[0].id);
                            lw_pod_t.put("source_location_name", source_location_name);
                            lw_pod_t.put("dest_location_name", dest_location_name);
                            lw_pod_t.put("servprov_name", servprov_name);
                            lw_pod_t.put("carrier_id", carrier_id);
                            lw_pod_t.put("pod_type", "1");
                            lw_pod_t.put("insert_user", lw_insert_user);
                            lw_pod_t.put("wms_unique_id", wms_unique_id);
                            lw_pod_t.put("execute_bu", shipment_num[0].execute_bu);
                            lw_pod_t.put("data_source", "WMS");
                            lw_pod_t.put("order_type", shipment_num[0].order_type);
                            if(shipment_num[0].execute_bu!='MMBU'){
                                $.queryService.insert("tm_lw_pod", lw_pod_t);
                                logmsg("========更新运单的正向汇率============")
                                var sm_sql = "update tri_tm_shipment set s_no_count=(select count(1) cou from tri_tm_lw_pod where shipment_no='"+shipment_no+"') where shipment_no='" + shipment_no + "'"
                                $.jdbcTemplate.update(sm_sql)
                                logmsg("========更新完运单的正向汇率============")
                            }
                        }else {
                            podno_num[0].put("pod_no", pod_no);
                            podno_num[0].put("shipment_no", shipment_no);
                            podno_num[0].put("shipment_id", shipment_num[0].id);
                            podno_num[0].put("source_location_name", source_location_name);
                            podno_num[0].put("dest_location_name", dest_location_name);
                            podno_num[0].put("servprov_name", servprov_name);
                            podno_num[0].put("carrier_id", carrier_id);
                            podno_num[0].put("pod_type", "1");
                            podno_num[0].put("wms_unique_id", wms_unique_id);
                            podno_num[0].put("execute_bu", shipment_num[0].execute_bu);
                            podno_num[0].put("data_source", "WMS");
                            podno_num[0].put("insert_user", lw_insert_user);
                            podno_num[0].put("order_type", shipment_num[0].order_type);
                            $.queryService.update("tm_lw_pod", podno_num[0]);
                            logmsg("========更新运单的正向汇率============")
                            var sm_sql = "update tri_tm_shipment set s_no_count=(select count(1) cou from tri_tm_lw_pod where shipment_no='"+shipment_no+"') where shipment_no='" + shipment_no + "'"
                            $.jdbcTemplate.update(sm_sql)
                            logmsg("========更新完运单的正向汇率============")
                        }
                        //只改parcel_zone海外 的箱号，封号，车牌号
                        if (order_type != null) {
                            if (order_type.indexOf("国际") >= 0) {
                                $.queryService.createUpdate("tm_shipment").eq("shipment_no", shipment_no)
                                    .set("truck_no", truck_no) //车牌号
                                    .set("container_no", container_no) //集装箱
                                    .set("seal_no", seal_no).update() //封号

                                var sm_loadbox = $.queryService.select("tm_shipment_loadbox")
                                    .eq("shipment_no", shipment_no)
                                    .ne("lot_no", lot_no)
                                    .findAll()

                                /*if (sm_loadbox.length == 0) {
                                   /!* $.jdbcTemplate.update("UPDATE SHIPMENT SET TOTAL_SHIP_UNIT_COUNT = " + pkgs +
                                        ", TOTAL_ITEM_PACKAGE_COUNT = " + qty +
                                        " WHERE SHIPMENT_XID = '" + shipmentid + "'")*!/
                                    $.queryService.createUpdate("tm_shipment")
                                        .eq("shipment_no",shipment_no)
                                        .set("pallets",pkgs)
                                        .set("qty",qty)
                                        .update();
                                } else {
                                   /!* $.jdbcTemplate.update("UPDATE SHIPMENT SET TOTAL_SHIP_UNIT_COUNT = TOTAL_SHIP_UNIT_COUNT +" + pkgs +
                                        ", TOTAL_ITEM_PACKAGE_COUNT = TOTAL_ITEM_PACKAGE_COUNT +" + qty +
                                        " WHERE SHIPMENT_XID = '" + shipmentid + "'")*!/
                                    $.queryService.createUpdate("tm_shipment")
                                        .eq("shipment_no",shipment_no)
                                        .set("pallets",pkgs+shipment_num[0].pallets)
                                        .set("qty",qty+shipment_num[0].qty)
                                        .update();
                                }*/
                            }
                        }
                         //调用生成回单个数方法
                         common.updateShipmentPodNumber($, shipment_no, null);
                        //190904 增加发出事件插入
                        //_EdiEventUpdate($, shipment_num[0], 'attribute_date3', 'TRINA.DEPART_MANUAL', leave_time)
                    } else {
                        logmsg("====error:仓库对应不正确，或者shipmentID错误=====")
                        throw "====error:仓库对应不正确，或者shipmentID错误==="+warehouse
                    }
                } else {
                    var origin_shipment_no=lotNo_num[0].shipment_no
                    var warehouse = warehouse_s.split("-")[1]
                    logmsg("====出库结果没查到的仓库为=" + warehouse)
                    var warehouse_num= $.queryService.select("md_location").eq("code",warehouse).findAll("name")
                    var shipment_num = $.queryService.select("tm_shipment")
                        .eq("shipment_no", shipment_no)
                        .findAll();
                    logmsg("====" + shipment_num.size())
                    if (shipment_num.size() < 1) {
                        throw "运单号：" + shipment_no + "在TMS中不存在"
                    }
                    if (warehouse_num.size() > 0) {
                        var tms_warehouse = warehouse_num[0].name
                        var pod_no = request.body.selectedRows[i].header.pod_no;
                        var bl_no = request.body.selectedRows[i].header.bl_no;

                        var pi_number = request.body.selectedRows[i].header.pi_number;
                        var type = request.body.selectedRows[i].header.type;
                        var power_s = request.body.selectedRows[i].header.power;
                        var power = power_s;
                        var qty = request.body.selectedRows[i].header.qty;
                        var part_no = request.body.selectedRows[i].header.part_no;
                        var total_vol = request.body.selectedRows[i].header.total_vol;
                        var container_no = request.body.selectedRows[i].header.container_no;
                        var seal_no = request.body.selectedRows[i].header.seal_no;
                        var tare_weight = request.body.selectedRows[i].header.tare_weight;
                        var truck_no = request.body.selectedRows[i].header.truck_no;
                        var load_start_time = request.body.selectedRows[i].header.load_start_time;
                        var leave_time = request.body.selectedRows[i].header.leave_time;
                        var pkgs = request.body.selectedRows[i].header.pkgs;
                        var gw = request.body.selectedRows[i].header.gw;
                        var volume = request.body.selectedRows[i].header.volume;
                        var remark = request.body.selectedRows[i].header.remark;
                        var dest_location_name = request.body.selectedRows[i].header.dest_location_name;
                        var clearing_company = request.body.selectedRows[i].header.clearing_company;
                        var clearing_company_erpid = request.body.selectedRows[i].header.clearing_company_erpid;
                        var creat_team = request.body.selectedRows[i].header.creat_team;
                        var create_user = request.body.selectedRows[i].header.insert_user
                        var customer = request.body.selectedRows[i].header.customer
                        var reservation_number = request.body.selectedRows[i].header.reservation_number

                        logmsg("----creat_team-------" + creat_team)
                        var cost_center = creat_team
                        logmsg("----cost_center-------" + cost_center)
                        var clearing_company_name = request.body.selectedRows[i].header.clearing_company_name;
                        var so = request.body.selectedRows[i].header.so;
                        var so_line = request.body.selectedRows[i].header.so_line;


                        for (var f = 0; f < lotNo_num.length; f++) {
                            lotNo_num[f].put("shipment_no", shipment_no);
                            lotNo_num[f].put("truck_no", truck_no);
                            lotNo_num[f].put("pod_no", pod_no);
                            lotNo_num[f].put("bl_no", bl_no);
                            lotNo_num[f].put("lot_no", lot_no);
                            lotNo_num[f].put("pi_number", pi_number);
                            lotNo_num[f].put("type", type);
                            lotNo_num[f].put("power", power);
                            lotNo_num[f].put("qty", qty);
                            lotNo_num[f].put("part_no", part_no);
                            lotNo_num[f].put("total_vol", total_vol);
                            lotNo_num[f].put("warehouse", tms_warehouse);
                            lotNo_num[f].put("container_no", container_no);
                            lotNo_num[f].put("seal_no", seal_no);
                            lotNo_num[f].put("tare_weight", tare_weight);
                            lotNo_num[f].put("load_start_time", load_start_time);
                            lotNo_num[f].put("leave_time", leave_time);
                            lotNo_num[f].put("pkgs", pkgs);
                            lotNo_num[f].put("gw", gw);
                            lotNo_num[f].put("volume", volume);
                            lotNo_num[f].put("remark", remark);
                            lotNo_num[f].put("dest_location_name", dest_location_name);
                            lotNo_num[f].put("clearing_company", clearing_company);
                            lotNo_num[f].put("clearing_company_erpid", clearing_company_erpid);
                            lotNo_num[f].put("clearing_company_name", clearing_company_name);
                            lotNo_num[f].put("creat_team", cost_center);
                            lotNo_num[f].put("so", so);
                            lotNo_num[f].put("so_line", so_line);
                            lotNo_num[f].put("bill_type", bill_type);
                            lotNo_num[f].put("create_user", create_user);
                            lotNo_num[f].put("execute_bu", execute_bu);
                            var order_type = shipment_num[0].order_type
                            lotNo_num[f].put("parcel_zone", order_type);
                            $.queryService.update("tm_shipment_loadbox", lotNo_num[f]);
                        }
                        logmsg("====================运单号为" + shipment_no)
                        logmsg("====================车牌号为" + truck_no)
                        container_no=common.isNullOrEmpty(container_no)?"":container_no
                        seal_no=common.isNullOrEmpty(seal_no)?"":seal_no
                        truck_no=common.isNullOrEmpty(truck_no)?"":truck_no
                        type=common.isNullOrEmpty(type)?"":type
                        total_vol=common.isNullOrEmpty(total_vol)?0:parseFloat(total_vol)
                        pkgs=common.isNullOrEmpty(pkgs)?0:parseInt(pkgs)
                        qty=common.isNullOrEmpty(qty)?0:parseFloat(qty)
                        var load_list=$.queryService.select("tm_shipment_loadbox").eq("shipment_no",shipment_no).findAll()
                        logmsg("====================查询到的数据为" + common.toJson(load_list))
                        var total_outbound_power = 0;
                        var total_outbound_pallets = 0;
                        var total_outbound_qty = 0;
                        if (load_list.length){
                            var containerno_set = new java.util.HashSet()
                            var sealno_set = new java.util.HashSet()
                            var truckno_set = new java.util.HashSet()
                            var type_set = new java.util.HashSet()
                            if (load_list.length){
                                load_list.forEach(function (load) {
                                    if (!common.isNullOrEmpty(load.container_no)){
                                        containerno_set.add(load.container_no)
                                    }
                                    if (!common.isNullOrEmpty(load.seal_no)){
                                        sealno_set.add(load.seal_no)
                                    }
                                    if (!common.isNullOrEmpty(load.truck_no)){
                                        truckno_set.add(load.truck_no)
                                    }
                                    if (!common.isNullOrEmpty(load.type)){
                                        type_set.add(load.type)
                                    }
                                    // if (load.wms_unique_id != wms_unique_id || load.lot_no!=lot_no || load.pod_no!=pod_no || load.reservation_number != reservation_number){
                                    //     total_vol+=parseFloat(load.total_vol)
                                    //     pkgs+=parseInt(load.pkgs)
                                    //     qty+=parseFloat(load.qty)
                                    // }
                                    total_outbound_power+=parseFloat(load.total_vol)
                                    total_outbound_pallets+=parseInt(load.pkgs)
                                    total_outbound_qty+=parseFloat(load.qty)
                                })
                                containerno_set.add(container_no)
                                sealno_set.add(seal_no)
                                truckno_set.add(truck_no)
                                type_set.add(type)
                            }
                            //container_no=containerno_set.toString().replace("[","").replace("]","").replaceAll(",","/")
                            //seal_no=sealno_set.toString().replace("[","").replace("]","").replaceAll(",","/")
                            //truck_no=truckno_set.toString().replace("[","").replace("]","").replaceAll(",","/")
                            type=type_set.toString().replace("[","").replace("]","").replaceAll(",",";")
                        }
                        //更新车牌号时更新对应的订单
                        var shipment_id_list_all=common.arrayList()
                        shipment_id_list_all.add(shipment_num[0].id)
                        try {
                            common.update_or_truck_no($,shipment_id_list_all,truck_no)
                        } catch (e) {
                            logmsg("===调用更新订单车牌号报错")
                        }
                        var all_shipment_no_list=common.get_other_lane_shipment_no($,shipment_no)
                        all_shipment_no_list.add(shipment_no)
                        if(load_list.size()>0){
                            $.queryService.createUpdate("tm_shipment")
                                .in("shipment_no",all_shipment_no_list)
                                .set("container_no",container_no)
                                .set("seal_no",seal_no)
                                .set("total_outbound_power",total_outbound_power)
                                .set("total_outbound_pallets",total_outbound_pallets)
                                .set("total_outbound_qty",total_outbound_qty)
                                // .set("item_goods",type)
                                .set("truck_no",truck_no)
                                .update();
                        }else{
                            $.queryService.createUpdate("tm_shipment")
                                .in("shipment_no",all_shipment_no_list)
                                .set("container_no",container_no)
                                .set("seal_no",seal_no)
                                .set("total_outbound_power",total_outbound_power)
                                .set("total_outbound_pallets",total_outbound_pallets)
                                .set("total_outbound_qty",total_outbound_qty)
                                // .set("item_goods",type)
                                .set("truck_no",truck_no)
                                .update();
                        }
                        logmsg("====================更新啦2")
                        if(!common.isNullOrEmpty(origin_shipment_no) && origin_shipment_no!=shipment_no){
                            //出库结果更新运单号了
                            var origin_load_list=$.queryService.select("tm_shipment_loadbox").eq("shipment_no",origin_shipment_no).findAll()
                            logmsg("====================查询到的数据为" + common.toJson(origin_load_list))
                            var origin_total_outbound_power = 0;
                            var origin_total_outbound_pallets = 0;
                            var origin_total_outbound_qty = 0;
                            if (origin_load_list.length){
                                if (origin_load_list.length){
                                    origin_load_list.forEach(function (load) {
                                        origin_total_outbound_power+=parseFloat(load.total_vol)
                                        origin_total_outbound_pallets+=parseInt(load.pkgs)
                                        origin_total_outbound_qty+=parseFloat(load.qty)
                                    })
                                }
                            }
                            $.queryService.createUpdate("tm_shipment")
                                .eq("shipment_no",origin_shipment_no)
                                .set("total_outbound_power",origin_total_outbound_power)
                                .set("total_outbound_pallets",origin_total_outbound_pallets)
                                .set("total_outbound_qty",origin_total_outbound_qty)
                                .update();
                        }
                        //2、修改lw_pod
                        // logmsg("--------------------shipmenti22222222222211"+shipmentid_num[0]);
                        var source_location_name = shipment_num[0].source_location_name
                        var dest_location_name = shipment_num[0].dest_location_name
                        var servprov_name = shipment_num[0].carrier
                        var carrier_id = shipment_num[0].carrier_id
                        //更新完费率后备用
                        var lw_insert_user = shipment_num[0].insert_user
                        var podno_num;
                        //pod表不以唯一标识字段作为唯一性校验，直接使用pod字段
                        // if(common.isNullOrEmpty(wms_unique_id)){
                        //     podno_num = $.queryService.select("tm_lw_pod").eq("pod_no", pod_no).findAll();
                        // }else{
                        //     podno_num = $.queryService.select("tm_lw_pod").eq("wms_unique_id", wms_unique_id).findAll();
                        // }
                        podno_num = $.queryService.select("tm_lw_pod").eq("pod_no", pod_no).findAll();
                        logmsg("========查询的pod数量为============"+podno_num.size())
                        if (podno_num.size() == 0) {
                            var lw_pod_t = common.hashMap();
                            lw_pod_t.put("pod_no", pod_no);
                            lw_pod_t.put("shipment_no", shipment_no);
                            lw_pod_t.put("shipment_id", shipment_num[0].id);
                            lw_pod_t.put("source_location_name", source_location_name);
                            lw_pod_t.put("dest_location_name", dest_location_name);
                            lw_pod_t.put("servprov_name", servprov_name);
                            lw_pod_t.put("carrier_id", carrier_id);
                            lw_pod_t.put("pod_type", "1");
                            lw_pod_t.put("insert_user", lw_insert_user);
                            lw_pod_t.put("wms_unique_id", wms_unique_id);
                            lw_pod_t.put("execute_bu", shipment_num[0].execute_bu);
                            lw_pod_t.put("data_source", "WMS");
                            lw_pod_t.put("order_type", shipment_num[0].order_type);
                            if(shipment_num[0].execute_bu!='MMBU'){
                                $.queryService.insert("tm_lw_pod", lw_pod_t);
                                logmsg("========更新运单的正向汇率============")
                                var sm_sql = "update tri_tm_shipment set s_no_count=(select count(1) cou from tri_tm_lw_pod where shipment_no='"+shipment_no+"') where shipment_no='" + shipment_no + "'"
                                $.jdbcTemplate.update(sm_sql)
                                logmsg("========更新完运单的正向汇率============")
                            }
                        }else {
                            podno_num[0].put("pod_no", pod_no);
                            podno_num[0].put("shipment_no", shipment_no);
                            podno_num[0].put("shipment_id", shipment_num[0].id);
                            podno_num[0].put("source_location_name", source_location_name);
                            podno_num[0].put("dest_location_name", dest_location_name);
                            podno_num[0].put("servprov_name", servprov_name);
                            podno_num[0].put("carrier_id", carrier_id);
                            podno_num[0].put("pod_type", "1");
                            podno_num[0].put("insert_user", lw_insert_user);
                            podno_num[0].put("wms_unique_id", wms_unique_id);
                            podno_num[0].put("execute_bu", shipment_num[0].execute_bu);
                            podno_num[0].put("data_source", "WMS");
                            podno_num[0].put("order_type", shipment_num[0].order_type);
                            $.queryService.update("tm_lw_pod", podno_num[0]);
                            logmsg("========更新运单的正向汇率============")
                            var sm_sql = "update tri_tm_shipment set s_no_count=(select count(1) cou from tri_tm_lw_pod where shipment_no='"+shipment_no+"') where shipment_no='" + shipment_no + "'"
                            $.jdbcTemplate.update(sm_sql)
                            logmsg("========更新完运单的正向汇率============")
                        }


                        //只改parcel_zone海外 的箱号，封号，车牌号

                        if (order_type != null) {
                            if (order_type.indexOf("国际") >= 0) {
                                $.queryService.createUpdate("tm_shipment").eq("shipment_no", shipment_no)
                                    .set("truck_no", truck_no) //车牌号
                                    .set("container_no", container_no) //集装箱
                                    .set("seal_no", seal_no).update() //封号

                                /*var sm_loadbox = $.queryService.select("tm_shipment_loadbox")
                                    .eq("shipment_no", shipment_no)
                                    .ne("lot_no", lot_no)
                                    .findAll()

                                if (sm_loadbox.length == 0) {
                                    /!* $.jdbcTemplate.update("UPDATE SHIPMENT SET TOTAL_SHIP_UNIT_COUNT = " + pkgs +
                                         ", TOTAL_ITEM_PACKAGE_COUNT = " + qty +
                                         " WHERE SHIPMENT_XID = '" + shipmentid + "'")*!/
                                    $.queryService.createUpdate("tm_shipment")
                                        .eq("shipment_no",shipment_no)
                                        .set("pallets",pkgs)
                                        .set("qty",qty)
                                        .update();
                                } else {
                                    /!* $.jdbcTemplate.update("UPDATE SHIPMENT SET TOTAL_SHIP_UNIT_COUNT = TOTAL_SHIP_UNIT_COUNT +" + pkgs +
                                         ", TOTAL_ITEM_PACKAGE_COUNT = TOTAL_ITEM_PACKAGE_COUNT +" + qty +
                                         " WHERE SHIPMENT_XID = '" + shipmentid + "'")*!/
                                    $.queryService.createUpdate("tm_shipment")
                                        .eq("shipment_no",shipment_no)
                                        .set("pallets",pkgs+shipment_num[0].pallets)
                                        .set("qty",qty+shipment_num[0].qty)
                                        .update();
                                }*/
                            }
                        }
                        //调用生成回单个数方法
                        common.updateShipmentPodNumber($, shipment_no, null);
                    } else {
                        logmsg("====error:仓库对应不正确，或者shipmentID错误。=====")
                        throw "====error:仓库对应不正确，或者shipmentID错误。====="+warehouse
                    }

                }
            } else if (bill_type == '自提') {
                var podno_num;
                //自提业务POD数据，不使用唯一标识
                // if(common.isNullOrEmpty(wms_unique_id)){
                //     podno_num = $.queryService.select("tm_lw_pod").eq("pod_no", request.body.selectedRows[i].header.pod_no).findAll();
                // }else{
                //     podno_num = $.queryService.select("tm_lw_pod").eq("wms_unique_id", wms_unique_id).findAll();
                // }
                podno_num = $.queryService.select("tm_lw_pod").eq("pod_no", request.body.selectedRows[i].header.pod_no).findAll();
                if (podno_num.size() == 0) {
                    var lw_pod_t = common.hashMap();
                    lw_pod_t.put("pod_no", request.body.selectedRows[i].header.pod_no);
                    lw_pod_t.put("source_location_name", reservoir_area);
                    lw_pod_t.put("pi", request.body.selectedRows[i].header.pi_number);
                    lw_pod_t.put("so", request.body.selectedRows[i].header.so);
                    lw_pod_t.put("pod_type", "0");
                    lw_pod_t.put("create_user", request.body.selectedRows[i].header.insert_user);
                    lw_pod_t.put("wms_unique_id", wms_unique_id);
                    lw_pod_t.put("execute_bu", execute_bu);
                    lw_pod_t.put("data_source", "WMS");
                    $.queryService.insert("tm_lw_pod", lw_pod_t);
                } else {
                    logmsg("===error:货单编号" + request.body.selectedRows[i].header.pod_no + "已存在===")
                }
            } else if (bill_type == '海外') {
                var header = request.body.selectedRows[i].header;
                logmsg("===========header==========" + header);
                var lotNo = header.lot_no;
                var wmsno = header.pod_no;
                var so_line = header.so_line;
                // 2023-08-24 海外POD改造，将数据按podno、lotno、soLine汇总
                var weiyibiaoshi;
                if(common.isNullOrEmpty(wms_unique_id)){
                    weiyibiaoshi = wmsno + '-' + lotNo + '-' + so_line;
                }else{
                    weiyibiaoshi =wms_unique_id + '+++' + wmsno + '-' + lotNo + '-' + so_line;
                }
                logmsg("======weiyibiaoshi=======" + weiyibiaoshi);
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
            update_list.add(shipment_no)
            var other_shipment_no_list=common.get_other_lane_shipment_no($,shipment_no)
            if(other_shipment_no_list.size()>0){
                update_list.addAll(other_shipment_no_list)
            }
            logmsg("==========要更新的运单号为"+common.toJson(update_list))
        }
    }
    logmsg("======overSeaGroupMap=======" + overSeaGroupMap);
    logmsg("======inlandInsertAllDataLis.length=======" + inlandInsertAllDataList.length);
    try {
        for (var key in overSeaGroupMap) {
            var groupList = overSeaGroupMap.get(key);
            logmsg("======key=======" + key);
            var checkWmsUniqueIdList = key.toString().split('+++');
            var splitKeyList = common.arrayList();
            var wms_unique_id = '';
            var splitStr = '';

            if (checkWmsUniqueIdList.length >= 2) {
              splitKeyList = checkWmsUniqueIdList[checkWmsUniqueIdList.length-1].toString().split('-');
              wms_unique_id = checkWmsUniqueIdList[checkWmsUniqueIdList.length-2];
              splitStr = checkWmsUniqueIdList[checkWmsUniqueIdList.length-1].toString();
            }else {
              splitKeyList = key.toString().split('-');
              splitStr = key;
            }
            logmsg("======wms_unique_id===2====" + wms_unique_id);
            logmsg("======splitKeyList===2====" + splitKeyList);
            logmsg("======splitStr===2====" + splitStr);

            if (splitKeyList.length >= 3) {
                //构造汇总数据
                var insert_map = common.hashMap();
                //20240531 根据“-”取值
                var pod_no = splitStr.substring(0, splitStr.indexOf('-'));//splitKeyList[0];
                var lot_no = splitStr.substring(splitStr.indexOf('-') + 1, splitStr.lastIndexOf('-'));//splitKeyList[1];
                var so_line =splitStr.substring(splitStr.lastIndexOf('-')+1,splitStr.length);// splitKeyList[2];
                var lotNo_num;
                var lotLine_num;
                if(wms_unique_id == ''){
                    lotNo_num = $.queryService.select("tm_shipment_loadbox").eq("lot_no", lot_no).eq("pod_no", pod_no).eq("so_line",so_line).findAll();
                    lotLine_num = $.queryService.select("tm_lw_pod_lotline").eq("lot_no", lot_no).eq("pod_no", pod_no).eq("so_line",so_line).findAll();
                }else{
                    lotNo_num = $.queryService.select("tm_shipment_loadbox").eq("wms_unique_id", wms_unique_id).findAll();
                    lotLine_num = $.queryService.select("tm_lw_pod_lotline").eq("wms_unique_id", wms_unique_id).findAll();
                }
                logmsg("======lotNo_num=======" + lotNo_num);
                logmsg("======lotLine_num=======" + lotLine_num);

                insert_map.put('pod_no', pod_no);
                insert_map.put('lot_no', lot_no);
                insert_map.put('so_line', so_line);
                insert_map.put('warehouse', null);
                insert_map.put('bl_no', null);
                insert_map.put('pi', null);//header.pi;
                insert_map.put('type', null);//header.type;
                insert_map.put('power', null);//header.power
                insert_map.put('qty', null);//header.qty;
                insert_map.put('part_no', null);//header.partno;
                insert_map.put('total_vol', null);//header.totalvol;
                insert_map.put('container_no', null);//header.containerno;
                insert_map.put('seal_no', null);//header.sealno;
                insert_map.put('tare_weight', null);//header.tareweight;
                insert_map.put('truck_no', null);//header.truckno;
                insert_map.put('load_start_time', null);//header.loadtime;
                insert_map.put('leave_time', null);//header.leavetime;
                insert_map.put('pkgs', null);//header.pkgs;
                insert_map.put('gw', null);//header.gw;
                insert_map.put('volume', null);//header.mea;
                insert_map.put('remark', null);//header.remark;
                insert_map.put('dest_location_name', null);//header.destlocation;
                insert_map.put('clearing_company', null);//header.clearing_company;
                insert_map.put('clearing_company_erpid', null);//header.clearing_company_erpid;
                insert_map.put('creat_team', null);//header.creat_team;
                insert_map.put('create_user', null);//header.insert_user
                insert_map.put('cost_center', null);//header.creat_team;
                insert_map.put('clearing_company_name', null);//header.clearing_company_name;
                insert_map.put('so', null);//header.so;
                insert_map.put('carrier', null);//header.servprov; //物流供应商
                insert_map.put('wms_servprov', null);//header.wms_servprov; //仓储供应商
                insert_map.put('wms_servprov_name', null);//header.wms_servprov_name; //仓储供应商
                insert_map.put('bill_type', '海外');//header.bill_type; //bill_type
                insert_map.put('zone', null);//header.zone; //zone
                insert_map.put('customer', null);
                insert_map.put('reservation_number', null);
                insert_map.put('wms_unique_id', wms_unique_id);
                for (var j = 0; j < groupList.length; j++) {
                    var header = groupList[j];
                    var agent_code = header.agent_code; //仓储供应商erpid
                    var warehouse = header.warehouse; //发货仓库
                    logmsg("======warehouse=======" + warehouse);
                    var zone = '';  //区域
                    var power = header.power; //power
                    var so = header.so; //so
                    var total_vol = header.total_vol; //totalvol
                    var qty = header.qty; //qty

                    var bl_no = header.bl_no;
                    var pi_number = header.pi_number;
                    logmsg("-------------pi-------" + pi_number)
                    var type = header.type;
                    var part_no = header.part_no;
                    var container_no = header.container_no;
                    var seal_no = header.seal_no;
                    var tare_weight = header.tare_weight;
                    var truck_no = header.truck_no;
                    var load_start_time = header.load_start_time;
                    var leave_time = header.leave_time;
                    var pkgs = parseInt(header.pkgs);
                    var gw = header.gw;
                    var volume = header.volume;
                    var remark = header.remark;
                    var dest_location_name = header.dest_location_name;
                    var clearing_company = header.clearing_company;
                    var clearing_company_erpid = header.clearing_company_erpid;
                    var creat_team = header.creat_team;
                    var clearing_company_name = header.clearing_company_name;

                    var customer = header.customer; //客户
                    var reservation_number = header.reservation_number; //商务预留号
                    if (common.isNullOrEmpty(warehouse)) {
                        throw '出库仓库不能为空'
                    } else {
                        var warehouse_split = warehouse.toString().split('-');
                        var reservoir_area_check = warehouse_split[0];
                        var warehouse_check = (warehouse_split.length > 1) ? warehouse_split[1] : null;

                        var zone_select = $.queryService.select("md_warehouse_all_query").eq("warehouse_code", reservoir_area_check)
                        if (warehouse_check) {
                            zone_select.eq("code", warehouse_check)
                        }else {
                            zone_select.isNull("code")
                        }
                        var zone_basemodel = zone_select.eq("is_active","1").isNotNull("country").findAll("name","zone");
                        if (zone_basemodel.length <= 0) {
                            throw '根据出库仓库[' + warehouse + ']的仓库代码['+ reservoir_area_check +']和库区代码['+ warehouse_check +']查询不到运输点，请先推送仓库地址同步接口'
                        }else {
                            zone = zone_basemodel[0].zone
                            if (common.isNullOrEmpty(zone)) {
                                throw '根据出库仓库[' + warehouse + ']的仓库代码['+ reservoir_area_check +']和库区代码['+ warehouse_check +']查询到的运输点['+ zone_basemodel[0].name +']未维护所属区域'
                            }
                        }
                    }
                    /*if (common.isNullOrEmpty(insert_map.warehouse)) {
                        insert_map.warehouse = warehouse;
                    }else {
                        insert_map.warehouse.replaceAll(warehouse,'');
                        insert_map.warehouse.replaceAll('//','');
                        insert_map.warehouse = common.isNullOrEmpty(insert_map.warehouse) ? warehouse : (insert_map.warehouse +'/'+warehouse);
                    }*/
                    if (common.isNullOrEmpty(insert_map.zone)) {
                        insert_map.zone = zone;
                    }else {
                        // insert_map.zone.replaceAll(zone,'');
                        // insert_map.zone.replaceAll('//','');
                        // insert_map.zone = common.isNullOrEmpty(insert_map.zone) ? zone : (insert_map.zone +'/'+zone);
                    }

                    if (!common.isNullOrEmpty(agent_code)) {
                        // LOCATION-ATTRIBUTE20=ERPID-ATTRIBUTE19=ERPCODE
                        var serv_num = $.queryService.select("md_carrier_query").eq("code",agent_code).findAll();
                        if (serv_num.size() <= 0) {
                            throw '根据ERPCODE['+agent_code+']未找到供应商数据';
                        }else{
                            header.servprov = serv_num[0].name;
                            header.servprov_gid = serv_num[0].id;
                            header.wms_servprov = serv_num[0].name;
                            header.wms_servprov_name = serv_num[0].full_name;
                        }
                    }
                    if (!common.isNullOrEmpty(header.servprov_gid)) {
                        if (common.isNullOrEmpty(insert_map.servprov_gid)) {
                          insert_map.carrier = header.servprov;
                          insert_map.carrier_id = header.servprov_gid;
                          insert_map.wms_servprov = header.wms_servprov;
                          insert_map.wms_servprov_name = header.wms_servprov_name;
                        }
                    }
                    //汇总数据
                    insert_map = tmCreateInsertGroupMapFunc(insert_map,bl_no,'bl_no');
                    insert_map = tmCreateInsertGroupMapFunc(insert_map,pi_number,'pi');
                    insert_map = tmCreateInsertGroupMapFunc(insert_map,type,'type');
                    insert_map = tmCreateInsertGroupMapFunc(insert_map,part_no,'part_no');
                    insert_map = tmCreateInsertGroupMapFunc(insert_map,container_no,'container_no');
                    insert_map = tmCreateInsertGroupMapFunc(insert_map,seal_no,'seal_no');
                    insert_map = tmCreateInsertGroupMapFunc(insert_map,truck_no,'truck_no');
                    insert_map = tmCreateInsertGroupMapFunc(insert_map,remark,'remark');
                    insert_map = tmCreateInsertGroupMapFunc(insert_map,dest_location_name,'dest_location_name');
                    insert_map = tmCreateInsertGroupMapFunc(insert_map,clearing_company,'clearing_company');
                    insert_map = tmCreateInsertGroupMapFunc(insert_map,clearing_company_erpid,'clearing_company_erpid');
                    insert_map = tmCreateInsertGroupMapFunc(insert_map,creat_team,'creat_team');
                    insert_map = tmCreateInsertGroupMapFunc(insert_map,clearing_company_name,'clearing_company_name');
                    insert_map = tmCreateInsertGroupMapFunc(insert_map,so,'so');
                    insert_map = tmCreateInsertGroupMapFunc(insert_map,warehouse,'warehouse');

                    if (common.isNullOrEmpty(insert_map.power)) {
                        insert_map.power = power;
                    }
                    if (common.isNullOrEmpty(insert_map.qty)) {
                        insert_map.qty = qty;
                    }else {
                        insert_map.qty = parseFloat(insert_map.qty) + (common.isNullOrEmpty(qty) ? 0 : parseFloat(qty));
                    }
                    if (common.isNullOrEmpty(insert_map.totalvol)) {
                        insert_map.total_vol = total_vol;
                    }else {
                        insert_map.total_vol = parseFloat(insert_map.total_vol) + (common.isNullOrEmpty(total_vol) ? 0 : parseFloat(total_vol));
                    }
                    if (common.isNullOrEmpty(insert_map.tare_weight)) {
                        insert_map.tare_weight = tare_weight;
                    }else {
                        insert_map.tare_weight = parseFloat(insert_map.tare_weight) + (common.isNullOrEmpty(tare_weight) ? 0 : parseFloat(tare_weight));
                    }
                    if (common.isNullOrEmpty(insert_map.pkgs)) {
                        insert_map.pkgs = parseInt(pkgs);
                    }else {
                        insert_map.pkgs = parseInt(parseInt(insert_map.pkgs) + (common.isNullOrEmpty(pkgs) ? 0 : parseInt(pkgs)));
                    }
                    if (common.isNullOrEmpty(insert_map.gw)) {
                        insert_map.gw = gw;
                    }else {
                        insert_map.gw = parseFloat(insert_map.gw) + (common.isNullOrEmpty(gw) ? 0 : parseFloat(gw));
                    }
                    if (common.isNullOrEmpty(insert_map.volume)) {
                        insert_map.volume = volume;
                    }else {
                        insert_map.volume = parseFloat(insert_map.volume) + (common.isNullOrEmpty(volume) ? 0 : parseFloat(volume));
                    }
                    insert_map.put('load_start_time', load_start_time);//header.loadtime;
                    insert_map.put('leave_time', leave_time);
                    insert_map.put('customer', customer);
                    insert_map.put('reservation_number', reservation_number);
                }
                logmsg("======insert_map=======" + insert_map);
                //海外回单表
                if (lotLine_num.size() <= 0) {
                    //数据来源仅为wms，则无需继续匹配，直接插表
                    insert_map.put("data_source", "WMS");
                    insert_map.put("execute_bu", "CMBU");
                    $.queryService.insert("tm_lw_pod_lotline", insert_map);
                    var update_sql = "update tri_tm_lw_pod_lotline set lot_eta = (case when leave_time is not null then leave_time+3 else null end) where id = '" + insert_map.id + "'"
                    if (zone == 'JPN') {
                        update_sql = "update tri_tm_lw_pod_lotline set lot_eta = (case when leave_time is not null then leave_time+5 else null end) where id = '" + insert_map.id + "'"
                    }
                    logmsg("======update_sql===3====" + update_sql);
                    $.queryService.jdbcTemplate.update(update_sql);
                }else {
                    // 有历史数据，则判断是否更新
                    // 1、新数据是否有供应商，无则不更新供应商字段，有则继续判断；
                    // 2、新数据有供应商数据，判断原数据的仓储/物流供应商是否一致，一致则更新两个供应商，不一致则不更新；
                    lotLine_num[0] = tmCreateLoadPortLineUpdateMap(lotLine_num[0],insert_map);
                    lotLine_num[0].put("zone", insert_map.zone);
                    lotLine_num[0].put("data_source", "WMS");
                    $.queryService.update("tm_lw_pod_lotline", lotLine_num[0]);
                    var update_sql = "update tri_tm_lw_pod_lotline set lot_eta = (case when leave_time is not null then leave_time+3 else null end) where id = '" + lotLine_num[0].id + "'"
                    if (zone == 'JPN') {
                        update_sql = "update tri_tm_lw_pod_lotline set lot_eta = (case when leave_time is not null then leave_time+5 else null end) where id = '" + lotLine_num[0].id + "'"
                    }
                    logmsg("======update_sql===3====" + update_sql);
                    $.queryService.jdbcTemplate.update(update_sql);
                }

                //装箱明细
                if (lotNo_num.size() <= 0) {
                    //新增
                    var shipment_loadbox_t = tmCreateLoadBoxInsertMap(insert_map);
                    $.queryService.insert("tm_shipment_loadbox", shipment_loadbox_t);
                } else {
                    //更新
                    for (var f = 0; f < lotNo_num.length; f++) {
                        lotNo_num[f] = tmCreateLoadBoxUpdateMap(lotNo_num[f], insert_map)
                        $.queryService.update("tm_shipment_loadbox", lotNo_num[f]);
                    }
                }
            }
        }
    } catch (e) {
        message+='第'+parseInt(i+1)+"条报错为:"+e
        update_flag=false
    }
    logmsg("执行异步之前代码")
    var task = $.newTaskContext('tm_wmstotmsinterface_task')
    var args=[]
    args[0]=rows
    args[1]=message
    args[2]=update_list
    $.task(task, args)

    var task = $.newTaskContext('tm_order_base_subscribe_task')
    var args2=[]
    args2[0]=update_list
    $.task(task, args2)
    logmsg("执行异步之后代码")
    respones.message=message
}
//根据运单号查询对应段运单号list
common.get_other_lane_shipment_no = function ($,shipment_no) {
    var other_shipment_no_list=common.arrayList()
    var order_release_id_list = $.queryService.select("tm_shipment").eq("shipment_no",shipment_no).findAll("order_release_id","order_type")
    if (order_release_id_list.size()>0 && order_release_id_list[0].order_type.indexOf("国际")>=0){
        var or_id=order_release_id_list[0].order_release_id
        if(!common.isNullOrEmpty(or_id)){
           var shipment_list= $.queryService.select("tm_shipment").eq("order_release_id",or_id).ne("shipment_no",shipment_no).findAll("shipment_no")
           if(shipment_list.size()>0){
               shipment_list.forEach(function (shipment){
                   other_shipment_no_list.add(shipment.shipment_no)
               })
           }
        }
    }
    return other_shipment_no_list;
}
function tmCreateInsertGroupMapFunc(insert_map,ziduan,ziduanming) {
    var ss = insert_map.get(ziduanming);
    if (common.isNullOrEmpty(insert_map.get(ziduanming))) {
        insert_map.put(ziduanming,ziduan);
    }else {
        var check_ss_list = ss.split('/');
        var flag = false;
        for (var kk = 0; kk < check_ss_list.length; kk++) {
            if (check_ss_list[kk] == ziduan || ss.indexOf(ziduan)>=0) {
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
/*构造更新lw_pod_lot_line*/
function tmCreateLoadPortLineUpdateMap(lotLine_num,header) {
    var lot_no = header.lot_no;
    var wms_no = header.pod_no;
    var tms_warehouse = header.warehouse
    var bl_no = header.bl_no;
    var pi_number = header.pi;
    logmsg("-------------pi-------" + pi_number)
    var type = header.type;
    var power_s = header.power;
    var power = power_s;
    var qty = header.qty;
    var part_no = header.part_no;
    var total_vol = header.total_vol;
    var container_no = header.container_no;
    var seal_No = header.seal_no;
    var tare_weight = header.tare_weight;
    var truck_no = header.truck_no;
    var load_start_time = header.load_start_time;
    var leave_time = header.leave_time;
    var pkgs = parseInt(header.pkgs);
    var gw = header.gw;
    var volume = header.volume;
    var remark = header.remark;
    var dest_location_name = header.dest_location_name;
    var clearing_company = header.clearing_company;
    var clearing_company_erpid = header.clearing_company_erpid;
    var creat_team = header.creat_team;
    var create_user = header.insert_user
    var cost_center = creat_team
    var clearing_company_name = header.clearing_company_name;
    var so = header.so;
    var so_line = header.so_line;
    var carrier = header.carrier; //物流供应商
    var carrier_id = header.carrier_id; //物流供应商ID
    var wms_servprov = header.wms_servprov; //仓储供应商
    var wms_servprov_name = header.wms_servprov_name; //仓储供应商

    var bill_type = header.bill_type; //bill_type

    lotLine_num.put("pod_no", wms_no);
    lotLine_num.put("bl_no", bl_no);
    lotLine_num.put("lot_no", lot_no);
    lotLine_num.put("pi", pi_number);
    lotLine_num.put("type", type);
    lotLine_num.put("power", power);
    lotLine_num.put("qty", qty);
    lotLine_num.put("item_number", qty);
    lotLine_num.put("total_vol", total_vol);
    lotLine_num.put("warehouse", tms_warehouse);
    lotLine_num.put("container_no", container_no);
    lotLine_num.put("seal_no", seal_No);
    lotLine_num.put("tare_weight", tare_weight);
    lotLine_num.put("load_start_time", load_start_time);
    lotLine_num.put("leave_time", leave_time);
    lotLine_num.put("pkgs", pkgs);
    lotLine_num.put("gw", gw);
    lotLine_num.put("volume", volume);
    lotLine_num.put("remark", remark);
    lotLine_num.put("dest_location_name", dest_location_name);
    lotLine_num.put("clearing_company", clearing_company);
    lotLine_num.put("clearing_company_erpid", clearing_company_erpid);
    lotLine_num.put("clearing_company_name", clearing_company_name);
    lotLine_num.put("creat_team", cost_center);
    lotLine_num.put("so", so);
    lotLine_num.put("so_line", so_line);
    lotLine_num.put("bill_type", bill_type);

    if (!common.isNullOrEmpty(header.carrier_id)) {
        if (lotLine_num.carrier == lotLine_num.wms_servprov) {
          lotLine_num.put("carrier", carrier);
          lotLine_num.put("carrier_id", carrier_id);
          lotLine_num.put("wms_servprov", wms_servprov);
          lotLine_num.put("wms_servprov_name", wms_servprov_name);
        }
    }
    return lotLine_num;
}
/*构造装箱明细插入map*/
function tmCreateLoadBoxInsertMap(header) {
    var map = common.hashMap();
    var lotNo = header.lot_no;
    var wmsno = header.pod_no;
    var tms_warehouse = header.warehouse
    var bl = header.bl_no;
    var pi = header.pi_number;
    var type = header.type;
    var power_s = header.power;
    var power = power_s;
    var qty = header.qty;
    var partno = header.part_no;
    var totalvol = header.total_vol;
    var containerNo = header.container_no;
    var sealNo = header.seal_no;
    var tareweight = header.tare_weight;
    var truckno = header.truck_no;
    var load_start_time = header.load_start_time;
    var leavetime = header.leave_time;
    var pkgs = parseInt(header.pkgs);
    var gw = header.gw;
    var volume = header.volume;
    var remark = header.remark;
    var destlocation = header.dest_location_name;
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
    var wms_unique_id = header.wms_unique_id;

    map.put("truck_no", truckno);
    map.put("pod_no", wmsno);
    map.put("bl_no", bl);
    map.put("lot_no", lotNo);
    map.put("pi_number", pi);
    map.put("type", type);
    map.put("power", power);
    map.put("qty", qty);
    map.put("part_no", partno);
    map.put("total_vol", totalvol);
    map.put("warehouse", tms_warehouse);
    map.put("container_no", containerNo);
    map.put("seal_no", sealNo);
    map.put("tare_weight", tareweight);
    map.put("load_start_time", load_start_time);
    map.put("leave_time", leavetime);
    map.put("pkgs", pkgs);
    map.put("gw", gw);
    map.put("volume", volume);
    map.put("remark", remark);
    map.put("dest_location_name", destlocation);
    map.put("clearing_company", clearing_company);
    map.put("clearing_company_erpid", clearing_company_erpid);
    map.put("clearing_company_name", clearing_company_name);
    map.put("creat_team", cost_center);
    map.put("so", so);
    map.put("so_line", so_line);
    map.put("bill_type", bill_type);
    map.put("create_user", create_user);
    map.put("parcel_zone", "");
    map.put("customer", customer);
    map.put("reservation_number", reservation_number);
    map.put("wms_unique_id", wms_unique_id);

    return map;
}
/*构造装箱明细更新map*/
function tmCreateLoadBoxUpdateMap(lotNo_num,header) {
    var lotNo = header.lot_no;
    var wmsno = header.pod_no;
    var tms_warehouse = header.warehouse
    var bl = header.bl_no;
    var pi = header.pi_number;
    var type = header.type;
    var power_s = header.power;
    var power = power_s;
    var qty = header.qty;
    var partno = header.part_no;
    var totalvol = header.total_vol;
    var containerNo = header.container_no;
    var sealNo = header.seal_no;
    var tareweight = header.tare_weight;
    var truckno = header.truck_no;
    var loadtime = header.load_start_time;
    var leavetime = header.leave_time;
    var pkgs = parseInt(header.pkgs);
    var gw = header.gw;
    var volume = header.volume;
    var remark = header.remark;
    var destlocation = header.dest_location_name;
    var clearing_company = header.clearing_company;
    var clearing_company_erpid = header.clearing_company_erpid;
    var creat_team = header.creat_team;
    var create_user = header.insert_user
    var cost_center = creat_team
    var clearing_company_name = header.clearing_company_name;
    var so = header.so;
    var so_line = header.so_line;
    var bill_type = header.bill_type; //bill_type

    lotNo_num.put("truck_no", truckno);
    lotNo_num.put("pod_no", wmsno);
    lotNo_num.put("bl_no", bl);
    lotNo_num.put("lot_no", lotNo);
    lotNo_num.put("pi_number", pi);
    lotNo_num.put("type", type);
    lotNo_num.put("power", power);
    lotNo_num.put("qty", qty);
    lotNo_num.put("part_no", partno);
    lotNo_num.put("total_vol", totalvol);
    lotNo_num.put("warehouse", tms_warehouse);
    lotNo_num.put("container_no", containerNo);
    lotNo_num.put("seal_no", sealNo);
    lotNo_num.put("tare_weight", tareweight);
    lotNo_num.put("load_start_time", loadtime);
    lotNo_num.put("leave_time", leavetime);
    lotNo_num.put("pkgs", pkgs);
    lotNo_num.put("gw", gw);
    lotNo_num.put("volume", volume);
    lotNo_num.put("remark", remark);
    lotNo_num.put("dest_location_name", destlocation);
    lotNo_num.put("clearing_company", clearing_company);
    lotNo_num.put("clearing_company_erpid", clearing_company_erpid);
    lotNo_num.put("clearing_company_name", clearing_company_name);
    lotNo_num.put("creat_team", cost_center);
    lotNo_num.put("so", so);
    lotNo_num.put("so_line", so_line);
    lotNo_num.put("bill_type", bill_type);
    lotNo_num.put("create_user", create_user);
    lotNo_num.put("parcel_zone", "");
    lotNo_num.put("wms_unique_id", header.wms_unique_id);
    return lotNo_num;
}
//异步执行wms出库接口的数据
tasks.tm_wmstotmsinterface_task = function ($, taskContext, args) {
    var rows=args[0]
    var message=args[1]
    var update_list=args[2]
    logmsg("---wms出库异步任务开始-")
    logmsg("---wms出库异步任务update_list-"+update_list)
    if (update_list.length){
        $.queryService.createUpdate("tm_shipment").in("shipment_no", update_list)
            .set("is_outgoing", "1").update()
    }
    var interface_log_map=common.hashMap()
    if (common.isNullOrEmpty(message)){
        interface_log_map.put("interface_status","10");	//接口状态-正常
    }else{
        interface_log_map.put("error_message",message);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    interface_log_map.put("interface_code","wmstotmsapi");	//接口代码
    interface_log_map.put("interface_name","仓库出库结果接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","WMS");	//外部系统
    interface_log_map.put("interface_way","接收");	//接口方式
    interface_log_map.put("request_data",common.toJson(rows));	//请求报文
    interface_log_map.put("response_data",message);	//响应报文
    $.queryService.insert("tm_interface_log",interface_log_map);

}


//250826 gaoyang 优化装车计划接口参数构造的明细查询，应对SCP接口的大批量数据
common.getBslFromScpInterface = function($, datas){
  //获取运单IDset
  var bsIdSet = new java.util.HashSet()
  datas.forEach(function(data){
    bsIdSet.add(data.id);
  })

  //查询运单明细
  var count1 = 0;
  var count2 = 0;
  var linesDataList = common.arrayList();
  var bsIdList = common.arrayList();
  bsIdSet.forEach(function (set) {
    count1++;
    count2++;
    if (count1 <= 50) {
        bsIdList.add(set)
    }else {
      var lines=$.queryService.select("tm_shipment_line_query").in("shipment_id",bsIdList).findAll()
      linesDataList.addAll(lines);
      count1 = 0;
      bsIdList.clear()
      bsIdList.add(set)
    }

    if (count2 == bsIdSet.size() && bsIdList.size()>0) {
      var lines=$.queryService.select("tm_shipment_line_query").in("shipment_id",bsIdList).findAll()
      linesDataList.addAll(lines);
      count1 = 0;
      bsIdList.clear()
    }
  })

  //将运单明细按运单id分组
  var linesDataMap = common.hashMap();
  if (linesDataList.length > 0) {
    for (var i = 0; i < linesDataList.length; i++) {
      if (!linesDataMap[linesDataList[i].shipment_id]) {
        var list = common.arrayList();
        list.add(linesDataList[i])
        linesDataMap.put(linesDataList[i].shipment_id.toString(), list)
      }else {
        linesDataMap.get(linesDataList[i].shipment_id.toString()).add(linesDataList[i]);
      }
    }
  }

  // logmsg("=======linesDataMap=======" + linesDataMap)
  return linesDataMap;
}

//装车计划构造参数方法
common.tm_build_Loading_plan_information = function($,datas){
    logmsg("=======构造装车计划接口参数开始=======" + datas)
    var json_data = common.arrayList();
    var linesDataMap = common.getBslFromScpInterface($,datas);
    datas.forEach(function(data){
        // var lines=$.queryService.select("tm_shipment_line_query").eq("shipment_id",data.id).findAll()
        var lines = linesDataMap.get(data.id.toString())
        if (!common.isNullOrEmpty(lines) && lines.length>0){
            lines=tm_create_shipment_lines($,lines)
        }else{
            var product_code_list=$.queryService.select("tm_order_release_line").eq("order_release_id",data.order_release_id).findAll("product_code")
            var type=""
            if (product_code_list.length){
                type=product_code_list[0].product_code
            }
            var map=common.hashMap(
                "type",type,
                "gpiNo",data.pi_no,
                "lineXid",data.shipment_no+"-001",
                "receipt_address",data.dest_location_name,
                "receiptDetailAddress",data.dest_location_description,
                "contact",data.dest_location_contact,
                "contactPhone",data.dest_location_contact_phone
            )
            logmsg("====map为"+common.toJson(map))
            var tem_list=common.arrayList();
            tem_list.add(map)
            lines=tem_list
        }
        var c_map = common.hashMap(
            "syncIdentifier",data.push_wms_flag=='1'?"U":(data.push_wms_flag=='2'?'D':'I'),  //同步标识
            "shipmentXid",data.shipment_no, //运单号
            "truckNo",data.truck_no, //车牌号
            "model",data.equipment, //车型
            "driver",data.driver_name, //司机
            "tel",data.driver_tel, //司机电话
            "blNo",data.bl_no, //提单号
            "orderNo",data.booking_no,
            "containerNo",data.container_no, //集装箱号
            "sealNo",data.seal_no, //铅封号
            "eta",data.m_eta==null?null:common.formatDateTime(data.m_eta, 'yyyy-MM-dd HH:mm:ss'), //eta
            "etd",data.f_etd==null?null:common.formatDateTime(data.f_etd, 'yyyy-MM-dd HH:mm:ss'), //ETD
            "isChanged",data.is_changed==0?false:true, //能否能够更改
            "earlyPickupDate",data.local_etd==null?null:common.formatDateTime(data.local_etd, 'yyyy-MM-dd HH:mm:ss'), //预计装箱时间
            "remark",data.order_remark, //备注
            "salesArea",data.sales_area, //销售区域
            "lines",lines //明细信息
        )
        json_data.add(c_map)
    })
    logmsg("=====装车计划接口参数为========" + json_data)
    var json = common.toJson(json_data)
    return json
}
//组装运单明细数据
function tm_create_shipment_lines($,lines) {
    var list=common.arrayList()
    lines.forEach(function (line) {
        var shipping_advice_list=$.queryService.select("tm_scp_shipping_advice").eq("id",line.shipping_advice_id).findAll()
        logmsg("=====装车计划接口参数为========" + shipping_advice_list)
        var map=common.hashMap()
        map.put("lineXid",line.shipment_line_no)
        map.put("so",line.so)
        map.put("soLine",line.so_line_no)
        map.put("customer",line.customer)
        map.put("gpiNo",line.gpi)
        map.put("customerPiNumber",line.customer_pi)
        map.put("whseid",line.warehouse_refer_code)
        map.put("putawayzone",line.reservoir_area_code)
        map.put("warehouse",line.warehouse_name)
        map.put("shipToDetailedAddress",line.sour__description)
        map.put("planArrivalTime",common.isNullOrEmpty(line.early_pickup_date)?null:common.formatDateTime(line.early_pickup_date, 'yyyy-MM-dd HH:mm:ss'))
        map.put("actualArrivalTime",common.isNullOrEmpty(line.actual_arrival_time)?null:common.formatDateTime(line.actual_arrival_time, 'yyyy-MM-dd HH:mm:ss'))
        map.put("lotNo",line.lot_no)
        map.put("qty",line.qty)
        map.put("pkgs",line.pallets)
        map.put("receiptAddress",line.dest__location_name)
        map.put("receiptDetailAddress",line.dest__description)
        map.put("type",line.product_name)
        map.put("power",line.power)
        shipping_advice_list.forEach(function (shipping_advice) {
            if (shipping_advice.data_source=='OMS') {
                map.put("shippingAdviceNo",shipping_advice.shipping_advice_no)
                map.put("shippingAdviceId",shipping_advice.shipping_advice_refer_id)
            }else{
                map.put("shippingAdviceNo",null)
                map.put("shippingAdviceId",null)
            }
        })
        /*map.put("contact",line.dest__attribute2)
        map.put("contactPhone",line.dest__attribute3)*/
        list.add(map)
    })
    return list
}


// 每天定时获取发货日期为第二天的运单的库区
tasks.spLineGetWhByLot = function($, taskContext, args) {
    logmsg("============spLineGetWhByLot===========")
    // 1、查询所有发货日期为第二天的运单及对应lotNo
    var sql = "SELECT BS.shipment_no, BS.local_etd, BSL.product_code, BSL.SOURCE_LOCATION_name, BSL.DEST_LOCATION_name, BSL.LOT_NO FROM TRI_TM_SHIPMENT_LINE BSL LEFT JOIN TRI_TM_SHIPMENT BS ON BSL.SHIPMENT_ID = BS.id WHERE BSL.scp_deleted!='Y' and TO_DATE(TO_CHAR(BS.local_etd + 1 / 3, 'YYYY-MM-dd'), 'YYYY-MM-dd') > (TO_DATE(to_CHAR(sysdate, 'YYYY-MM-dd'), 'YYYY-MM-dd')) AND BS.local_etd IS NOT NULL AND BS.shipment_type IN ('1','2') AND BSL.LOT_NO IS NOT NULL AND BSL.LOT_NO <> 'null'";
    logmsg("============更新库区sql===========" + sql);
    var list = $.queryService.jdbcTemplate.queryForList(sql);
    logmsg("============更新库区list===========" + common.toJson(list));
    // 2、给数据按lotNo分组/给lot去重并构造接口数据
    if (list.length > 0) {
        var map_by_lot = common.hashMap();
        var datas = common.arrayList();
        var datas_set = new java.util.HashSet();
        // 2.1、按lot分组
        for (var i = 0; i < list.length; i++) {
            if (!common.isNullOrEmpty(list[i].LOT_NO)) {
                datas_set.add(list[i].LOT_NO);
                if (!map_by_lot.get(list[i].LOT_NO)) {
                    var list_group = common.arrayList();
                    list_group.add(list[i].shipment_no);
                    map_by_lot.put(list[i].LOT_NO,list_group);
                }else {
                    map_by_lot.get(list[i].LOT_NO).add(list[i].shipment_no);
                }
            }
        }
        logmsg("============map_by_lot===========" + map_by_lot);
        // 2.2、构造接口请求数据
        datas_set.forEach(function(datas_setr){
            var map = common.hashMap();
            map.put("pBatch",datas_setr);
            map.put("shipment_gid",map_by_lot.get(datas_setr));
            datas.add(map);
        })
        logmsg("============更新库区的datas===========" + datas);
        // 3、调用wms库区接口，获取最新库区，并更新运单明细
        var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
        var result=adapterProtocolService.outputs(null,"get_warehouse_info_by_lot", datas);
        logmsg("=====更新库区返回结果为"+common.toJson(result))
        var result_datas =JSON.parse(result).data
        var interface_log_map = common.hashMap();
        var error_message = '';
        var success_message = '';
        var check_map = common.hashMap(); //仓库校验map
        var success_list=common.arrayList()
        var shipment_no_list=common.arrayList()
        result_datas.forEach(function (data) {
            var success_map=common.hashMap()
            try {
                var o_warehouse = scpStrIsNullOrEmpty(JSON.parse(data.x_return_mesg).o_warehouse) ? null : JSON.parse(data.x_return_mesg).o_warehouse
                var o_whseid = scpStrIsNullOrEmpty(JSON.parse(data.x_return_mesg).o_whseid) ? null : JSON.parse(data.x_return_mesg).o_whseid
                var p_batch = scpStrIsNullOrEmpty(JSON.parse(data.x_return_mesg).p_batch) ? null : JSON.parse(data.x_return_mesg).p_batch
                logmsg("==========仓库名称为"+o_warehouse+"===========仓库代码为"+o_whseid+"===========p_batch为"+p_batch)
                if (o_warehouse != null) {
                    var o_warehouse_list = o_warehouse.split('-');
                    o_warehouse = o_warehouse_list[o_warehouse_list.length-1]
                    if (!check_map.get(o_warehouse)) {
                        var location_list = $.queryService.select("md_location").eq("name", o_warehouse).findAll("id")
                        if (location_list.length <= 0) {
                            // throw '返回的仓库'+ o_warehouse +'不正确'
                            check_map.put(o_warehouse,'NONE');
                        }else {
                            check_map.put(o_warehouse,location_list[0].id);
                        }
                    }
                    var location_id = check_map.get(o_warehouse)
                    var lotNo = p_batch;
                    var bs_gid_list = map_by_lot.get(p_batch);
                    logmsg("============bs_gid_list===========" + bs_gid_list);
                    if (location_id == 'NONE') {
                        throw '运单'+ bs_gid_list +'对应lotNo['+ lotNo +']返回的仓库'+ o_warehouse +'不正确；\n\t'
                    }else {
                        var old_source_location_gids=$.queryService.select("tm_shipment_line").in("shipment_no",bs_gid_list).eq("lot_no",lotNo).findAll("reservoir_area")
                        var old_res=""
                        if (old_source_location_gids.length){
                            old_res=old_source_location_gids[0].reservoir_area
                        }
                        var shipl_update = $.queryService.createUpdate("tm_shipment_line").in("shipment_no",bs_gid_list).eq("lot_no",lotNo)
                        if (!common.isNullOrEmpty(o_whseid)) {
                            shipl_update.set("reservoir_area_id",location_id).set("reservoir_area",o_warehouse)
                        }
                        shipl_update.update();
                        success_message = success_message + '运单'+ bs_gid_list +'对应lotNo['+ lotNo +']查询到有效仓库['+ o_warehouse +']并更新库区为['+ o_warehouse +']；\n\t'
                        success_map.put("shipment_no",bs_gid_list)
                        success_map.put("lot_no",lotNo)
                        success_map.put("old_res",old_res)
                        success_map.put("o_warehouse",o_warehouse)
                        if (old_res!=o_warehouse){
                            //表示原仓库和现仓库不一致才更新
                            success_list.add(success_map)
                            shipment_no_list.addAll(bs_gid_list)
                        }

                    }
                }else {
                    var lotNo = p_batch;
                    var bs_gid_list = map_by_lot.get(p_batch);
                    throw '运单'+ bs_gid_list +'对应lotNo['+ lotNo +']未查询到有效仓库；\n\t'
                }
            } catch (e) {
                error_message = error_message + e;
            }
        })
        logmsg("======success_list为"+common.toJson(success_list))
        logmsg("======shipment_gid_list为"+common.toJson(shipment_no_list))
        //发送邮件给物流和承运商
        if (shipment_no_list.length){
            try {
                common.tmSendUpdateReseEmail($, success_list, shipment_no_list)
            } catch (e) {
                logmsg("=========发送邮件报错"+e)
            }
        }
        if (error_message != '') {
            if (JSON.parse(result).bizcode=='10000') {
                // 调用成功，但有处理有异常信息
                interface_log_map.put("error_message",error_message+'\n\t'+success_message);	//异常信息
                interface_log_map.put("interface_status","20");	//接口状态-异常
            }else {
                //调用失败
                interface_log_map.put("error_message",JSON.parse(result).bizmsg);	//异常信息
                interface_log_map.put("interface_status","20");	//接口状态-异常
            }
        }else {
            if(JSON.parse(result).bizcode=='10000'){
                //调用成功，无异常信息
                interface_log_map.put("interface_status","10");	//接口状态-正常
                interface_log_map.put("error_message",success_message);	//异常信息
            }else{
                //调用失败
                interface_log_map.put("error_message",JSON.parse(result).bizmsg);	//异常信息
                interface_log_map.put("interface_status","20");	//接口状态-异常
            }
        }
        interface_log_map.put("interface_code","get_warehouse_info_by_lot");	//接口代码
        interface_log_map.put("interface_name","根据lot号获取仓库信息接口-更新运单明细");	//接口描述
        interface_log_map.put("interface_type","HTTP");	//接口类型
        interface_log_map.put("external_system","WMS");	//外部系统
        interface_log_map.put("interface_way","发起");	//接口方式
        interface_log_map.put("request_data",common.toJson(datas));	//请求报文
        interface_log_map.put("response_data",result);	//响应报文
        $.queryService.insert("tm_interface_log",interface_log_map);
    }else {
        var interface_log_map = common.hashMap();
        interface_log_map.put("interface_status","10");	//接口状态-正常
        interface_log_map.put("error_message","无请求数据");	//异常信息
        interface_log_map.put("interface_code","get_warehouse_info_by_lot");	//接口代码
        interface_log_map.put("interface_name","根据lot号获取仓库信息接口-更新运单明细");	//接口描述
        interface_log_map.put("interface_type","HTTP");	//接口类型
        interface_log_map.put("external_system","WMS");	//外部系统
        interface_log_map.put("interface_way","发起");	//接口方式
        interface_log_map.put("request_data","[]");	//请求报文
        interface_log_map.put("response_data","");	//响应报文
        $.queryService.insert("tm_interface_log",interface_log_map);
    }
}
//判断数字是否未填
function scpStrIsNullOrEmpty(str) {
    if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
        return true;
    }else {
        return false;
    }
}//更新库区功能发送邮件
common.tmSendUpdateReseEmail = function($,success_list,shipment_gid_list){
    var logwireHost = common.get_preference($,'LogwireHost', '');
    logmsg("=======发送库区更新功能列表为"+common.toJson(success_list))
    logmsg("=======发送库区更新运单列表为"+common.toJson(shipment_gid_list))
    success_list.forEach(function (item) {
        var serv_list= $.queryService.select("tm_shipment_query").in("shipment_no",item.shipment_no).findAll("carrier","insert_user","carrier_id")
        item.put("carrier",serv_list[0].carrier_id)
        item.put("insert_user",serv_list[0].insert_user)
    })
    logmsg("=========组装之后的列表为"+common.toJson(success_list))
    var serv_map = success_list.stream().collect(Collectors.groupingBy(function (order_release) {
        return (order_release.carrier==null?"":order_release.carrier)
    }));
    serv_map.forEach(function (key,list) {
        logmsg("===承运商为"+key)
        // 构造邮件
        // 1、标题
        var title="库区更新邮件";
        if (common.isNullOrEmptyNew(logwireHost) || logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0) {
            title="库区更新邮件(测试)";
        }
        // 2.2、正文
        var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>库区更新邮件提醒，具体信息如下：</h4>"

        content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>运单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>lotNo</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>原仓库</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>新仓库</th></tr>"
        for (var k = 0; k < list.length; k++) {
            list[k].shipment_no = common.isNullOrEmpty(list[k].shipment_no) ? '' : list[k].shipment_no;
            list[k].lot_no = common.isNullOrEmpty(list[k].lot_no) ? '' : list[k].lot_no;
            list[k].old_res = common.isNullOrEmpty(list[k].old_res) ? '' : list[k].old_res;
            list[k].o_warehouse = common.isNullOrEmpty(list[k].o_warehouse) ? '' : list[k].o_warehouse;
            content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].shipment_no +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].lot_no +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].old_res +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].o_warehouse +"</td></tr>";
        }
        content = content + "</table>"
        content = content + "<h5>谢谢！</h5></body></html>"
        var emailList = common.arrayList();//接收邮箱列表

        // 2.3、邮箱列表
        //查找所有的承运商
        var contact_cancel_list=$.queryService.select("md_contact_with_carrier").eq("party__id",key).findAll()
        if(contact_cancel_list.size()>0){
            contact_cancel_list.forEach(function (contact){
                emailList.add(contact.email)
            })
        }
        logmsg("承运商emailList=========="+emailList);
        //记录邮件发送日志
        var email_log_map=common.hashMap()
        email_log_map.put("email_type","库区更新")
        email_log_map.put("email_from","mail.trinasolar.com")
        email_log_map.put("email_to",emailList)
        email_log_map.put("email_title",title)
        email_log_map.put("email_text",content)
        email_log_map.put("insert_user",$.userName)
        $.queryService.insert("tm_email_log",email_log_map);
        if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
            //测试环境
            var email_list=common.arrayList()
            email_list.add('719603766@qq.com')
            messageEmailService.send(title, content,email_list, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }else{
            //生产
            messageEmailService.send(title, content, emailList, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }

    })
    var insert_user_map = success_list.stream().collect(Collectors.groupingBy(function (order_release) {
        return order_release.insert_user
    }));
    insert_user_map.forEach(function (key,list) {
        logmsg("===运单创建人为"+key)
        // 构造邮件
        // 1、标题
        var title="库区更新邮件";
        if (common.isNullOrEmptyNew(logwireHost) || logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0) {
            title="库区更新邮件(测试)";
        }
        // 2.2、正文
        var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>库区更新邮件提醒，具体信息如下：</h4>"

        content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>运单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>lotNo</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>原仓库</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>新仓库</th></tr>"
        for (var k = 0; k < list.length; k++) {
            list[k].shipment_no = common.isNullOrEmpty(list[k].shipment_no) ? '' : list[k].shipment_no;
            list[k].lot_no = common.isNullOrEmpty(list[k].lot_no) ? '' : list[k].lot_no;
            list[k].old_res = common.isNullOrEmpty(list[k].old_res) ? '' : list[k].old_res;
            list[k].o_warehouse = common.isNullOrEmpty(list[k].o_warehouse) ? '' : list[k].o_warehouse;
            content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].shipment_no +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].lot_no +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].old_res +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].o_warehouse +"</td></tr>";
        }
        content = content + "</table>"
        content = content + "<h5>谢谢！</h5></body></html>"
        // 2.3、邮箱列表
        var emailList = common.arrayList();//接收邮箱列表
        //查找插入用户邮箱
        var user_email_list=$.queryService.select("user").eq("user_gid",key).findAll("email")
        user_email_list.forEach(function (email) {
            emailList.add(email.email)
        })
        logmsg("运单创建人emailList=========="+emailList);
        //记录邮件发送日志
        var email_log_map=common.hashMap()
        email_log_map.put("email_type","库区更新")
        email_log_map.put("email_from","mail.trinasolar.com")
        email_log_map.put("email_to",emailList)
        email_log_map.put("email_title",title)
        email_log_map.put("email_text",content)
        email_log_map.put("insert_user",$.userName)
        $.queryService.insert("tm_email_log",email_log_map);
        if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
            //测试环境
            var email_list=common.arrayList()
            email_list.add('dade.dong@greaconsulting.com')
            messageEmailService.send(title, content,email_list, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }else{
            //生产
            messageEmailService.send(title, content, emailList, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }
    })
}


//运单表的回单数量：即一个运单对应的回单个数。
common.updateShipmentPodNumber = function($, shipmentNo, shipmentId){
   try{
      //查询回单数量，更新运单信息
     var podList = $.queryService.select("tm_lw_pod").eq("shipment_no",shipmentNo).count();
     logger.info("podList====="+podList)
     if(common.isNullOrEmpty(shipmentNo)) {
         //更新运单信息
         $.queryService.createUpdate("tm_shipment").in("id",shipmentId).set("pod_number",podList).update();
     }else{
         $.queryService.createUpdate("tm_shipment").in("shipment_no",shipmentNo).set("pod_number",podList).update();
     }

   }catch(e){
      logger.info("更新回单数量错误====================:"+e);
   }

}


//异步执行wms出库接口的数据,运单对应的基础订单进行订阅
tasks.tm_order_base_subscribe_task = function ($, taskContext, args) {
    var update_list=args[0]
    logmsg("---tm_order_base_subscribe_task异步任务开始-")
    logmsg("---tm_order_base_subscribe_task异步任务update_list-"+update_list)
    if (update_list.length){
        var ob_list= $.queryService.select("tm_shipment").in("shipment_no",update_list).llike("order_type","国际").findAll("order_base_no");
        if(ob_list.size()>0){
            var ob_no_list=common.arrayList()
            ob_list.forEach(function (ob){
                ob_no_list.add(ob.order_base_no)
            })
            var obs=$.queryService.select("tm_cmbu_oversea_order_base_query").isNull("query_id").in("order_base_no",ob_no_list).findAll();
            logmsg("====对应的基础订单为"+common.toJson(obs))
            if(obs.size()>0){
                //调用订阅方法
                common.tmElaneOceanSubscribeCommon($,obs)
            }
        }
    }
}
