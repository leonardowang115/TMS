function logmsg(msg) {
    common.getLogger("**********tm_order_release_import.js**********").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
/**
* 国际组件运输订单导入
* 描述: 1、国际组件运输订单导入, 根据导入车辆数判断生成的订单。只有新增，无修改。
* @param $
* @auth hss 20250310
*/
actions.tm_cmbu_oversea_order_release_import_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》国际组件运输订单导入=======================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
    //对数据进行循环操作
    var insertList = common.arrayList();//插入数据
     for (var i = 0; i < rows.length; i++) {
        var number = i+2;
        var row=rows[i].header //头数据
        if(row.vehicle_demand<=0){
           var args= [number];
           throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cmbu_oversea_order_release_import_ac.vehicle_demand", args, "默认内容");                   
        }
        
        if(row.order_type!="国际组件" && row.order_type!="国际料件"){
            var args= [number];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cmbu_oversea_order_release_import_ac.order_type", args, "默认内容");                   
        }
        //根据车辆需求数生成订单数量
        for(var j=0 ;j < row.vehicle_demand; j++){
            var map = common.hashMap();
            map.putAll(row)
            insertList.add(map)
        }
     }
          
     $.queryService.batchInsert("tm_order_release",insertList);  
}


/**
* 国内组件运输订单导入
* 描述: 1、国际组件运输订单导入, 根据导入车辆数判断生成的订单。只有新增，无修改。
* @param $
* @auth hss 20250310
*/
actions.tm_cmbu_inland_order_release_import_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》国内组件运输订单导入=======================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
    //对数据进行循环操作
    var insertList = common.arrayList();//插入数据
     for (var i = 0; i < rows.length; i++) {
        var number = i+2;
        var row=rows[i].header //头数据
        if(row.vehicle_demand<=0){
           var args= [number];
           throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cmbu_oversea_order_release_import_ac.vehicle_demand", args, "默认内容");                   
        }
        
        /*if(row.order_type!="国内组件" && row.order_type!="国内料件"){
            var args= [number];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cmbu_inland_order_release_import_ac.order_type", args, "默认内容");                   
        }*/
        //根据车辆需求数生成订单数量
        for(var j=0 ;j < row.vehicle_demand; j++){
            var map = common.hashMap();
            map.putAll(row)
            insertList.add(map)
        }
     }
          
     $.queryService.batchInsert("tm_order_release",insertList);  
}


//支架国内订单导入功能
actions.tm_inland_order_release_import = function ($, ns, request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    logmsg("=====支架国内订单导入数据为" + common.toJson(rows))
    var row;
    var message = '';
    var check_map = common.hashMap()
    if(rows.size()<=0){
        throw '导入文件为空或者模板错误,请检查'
    }
    //先校验此次导入的委托书号不能和库里已有的重复
    common.tm_check_bl_no_repeat($, rows, check_map)
    for (var i = 0; i < rows.length; i++) {
        row = rows[i].header
        var flag = true
        //校验参数
        try {
            var list = common.tm_check_tms_order_release_import($, row, check_map)
            logmsg("=====生成的列表为" + common.toJson(list))
        } catch (e) {
            message += "第" + (i + 2) + "行数据中" + e + ";"
            flag = false
        }
        if (flag) {
            list.forEach(function (item) {
                item.order_no = $.businessNumberService.generateByCode("order_release_no");
                item.execute_bu = 'TBU'
                $.queryService.insert("tm_order_release", item)
            })
            //按照提单号分组
            var bl_no_map = list.stream().collect(Collectors.groupingBy(function (row) {
                return row.bl_no
            }));
            bl_no_map.forEach(function (key, list) {
                var order_release_id_list = common.arrayList()
                list.forEach(function (item) {
                    order_release_id_list.add(item.id)
                })
                var is_rate_bs_list = $.queryService.select("tm_order_release").eq("bl_no", key).notIn("id", order_release_id_list).findAll("is_rate_bs")
                if (is_rate_bs_list.length <= 0) {
                    $.queryService.createUpdate("tm_order_release").eq("id", list[0].id)
                        .set("is_rate_bs", "1").update()
                } else {
                    var flag = true
                    is_rate_bs_list.forEach(function (rate_bs) {
                        if (rate_bs.is_rate_bs == "1") {
                            flag = false
                        }
                    })
                    if (flag) {
                        $.queryService.createUpdate("tm_order_release").eq("id", list[0].id)
                            .set("is_rate_bs", "1").update()
                    }
                }
            })

        }

    }
    if (!common.isNullOrEmpty(message)) {
        throw message
    } else {
        response.message = '导入完成'
    }
}
//校验委托书号库里是否已存在
common.tm_check_bl_no_repeat = function ($, rows, check_map) {
    var message = ""
    var bl_no_map = common.hashMap()
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i].header
        if (!common.isNullOrEmpty(row.bl_no)) {
            if (bl_no_map[row.bl_no] == null) {
                bl_no_map.put(row.bl_no, "1")
            } else {
                throw '第' + (i + 1) + "行的委托书号:" + row.bl_no + "重复;"
            }
        }
        try {
            if (!common.isNullOrEmpty(row.bl_no)) {
                var check_list = common.arrayList()
                if (!check_map["委托书号"]) {
                    //没有此类数据
                    check_map["委托书号"] = common.hashMap()
                }
                if (!check_map["委托书号"][row.bl_no]) {
                    //没有此类数据
                    var sql="select DISTINCT tms.order_no from tri_tm_order_release tms join tri_tm_shipment sp ON tms.id =sp.order_release_id  WHERE sp.complete_status!='CLOSED' and tms.bl_no='"+row.bl_no+"'";
                    var list=$.jdbcTemplate.queryForList(sql);
                    check_map["委托书号"][row.bl_no] = list
                }
                check_list = check_map["委托书号"][row.bl_no]
                if (check_list.size()) {
                    throw '第' + (i + 1) + "行的委托书号:" + row.bl_no + "已存在;"
                }
            }
        } catch (e) {
            message += e
        }
    }
    if (!common.isNullOrEmpty(message)) {
        throw message
    }


}

//校验数据是否正确
common.tm_check_tms_order_release_import = function ($, row, check_map) {
    var item_list = common.arrayList()
    //共同校验
    common.tm_common_check_or_import($, row, check_map)
    if (row.order_type.indexOf("国内")>=0) {
        //报价方式
        if (!common.isNullOrEmpty(row.quotation_form)) {
            if (row.quotation_form == '物流招标' || row.quotation_form == '物流竞价') {
                row.quotation_form = (row.quotation_form == '物流招标') ? "1" : "6"
            } else {
                throw '国内报价形式只能为物流招标或物流竞价'
            }
        }

        //收货地点
        if (!common.isNullOrEmpty(row.dest_location_name)) {
            var check_list = common.arrayList();
            if (!check_map[row.dest_location_name]) {
                //没有此类数据
                check_map[row.dest_location_name] = $.queryService.select("md_location").eq("name", row.dest_location_name).findAll();
            }
            check_list = check_map[row.dest_location_name];
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].name == row.dest_location_name) {
                    row.dest_location_id = check_list[n].id
                    row.dest_location_postal = check_list[n].postal_code
                    row.dest_location_country = check_list[n].country
                    row.dest_location_province = check_list[n].province
                    row.dest_location_city = check_list[n].city
                    row.dest_location_district = check_list[n].district
                    row.dest_location_description = check_list[n].description
                    check_flag = false;
                    break;
                }
            }
            if (check_flag) {
                throw '填写了无效的收货地点:' + row.dest_location_name
            }

        } else {
            throw '收货地点为空'
        }

        //委托书号
        if (common.isNullOrEmpty(row.bl_no)) {
            throw '委托书号为空'
        }
        //业务类型
        if (common.isNullOrEmpty(row.business_type)) {
            throw '业务类型为空'
        } else {
            var check_list = common.arrayList();
            if (!check_map.inland_business_type) {
                //没有此类数据
                check_map.inland_business_type = $.queryService.select("md_base_data").eq("query_type", "tm_inland_business_type").findAll();
            }
            check_list = check_map.inland_business_type;
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].sou1 == row.business_type) {
                    check_flag = false;
                    break;
                }
            }
            if (check_flag) {
                throw '业务类型填写错误:' + row.business_type
            }
        }
        //货物信息
        if (common.isNullOrEmpty(row.goods_info)) {
            throw '货物信息为空'
        }
        //车型
        if (common.isNullOrEmpty(row.equipment)) {
            throw '车型为空'
        } else {
            //基础数据校验
            var check_list = common.arrayList();
            if (!check_map[row.equipment]) {
                //没有此类数据
                check_map[row.equipment] = $.queryService.select("md_equipment_truck_query").eq("name", row.equipment).findAll();
            }
            check_list = check_map[row.equipment];
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].name == row.equipment) {
                    row.equipment_id = check_list[n].id
                    check_flag = false;
                    break;
                }
            }
            if (check_flag || row.equipment.indexOf("飞翼车")>=0) {
                throw '填写了无效的车型:' + row.equipment
            }
        }
        //运输方式
        if (!common.isNullOrEmpty(row.transport_mode)) {
            var check_list = common.arrayList();
            if (!check_map.transport_mode) {
                //没有此类数据
                check_map.transport_mode = $.queryService.select("choice").eq("category", "transport_mode_for_tbu").findAll();
            }
            check_list = check_map.transport_mode;
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].label == row.transport_mode) {
                    row.transport_mode=check_list[n].value
                    check_flag = false;
                    break;
                }
            }
            if (check_flag) {
                throw '运输方式填写错误:' + row.transport_mode
            }
        } else {
            throw '运输方式为空'
        }
        //项目经理确认
        if (!common.isNullOrEmpty(row.project_manager)){
            //项目经理不为空时
            var manage_list= $.queryService.select("choice").eq("category", "user_id").eq("label",row.project_manager).findAll("value");
            if (manage_list.length){
                row.project_manager=manage_list[0].value
            }else {
                //使用姓名查不到使用工号查
                manage_list= $.queryService.select("choice").eq("category", "user_id").eq("value","DEFAULT."+row.project_manager).findAll("value");
                if (manage_list.length){
                    row.project_manager=manage_list[0].value
                }else{
                    throw '填写了无效的项目经理:' + row.project_manager
                }
            }
        }
        //国内费率匹配
        common.tm_inland_rate_mate($,row,check_map,false)
        //按照车辆数,生成对应条数的订单数据
        logmsg("=====车辆需求数量为" + row.vehicle_demand)
        if (common.isNullOrEmpty(row.vehicle_demand)) {
            row.vehicle_demand = 1
        }
        for (var j = 0; j < row.vehicle_demand; j++) {
            logmsg("======j为" + j + "时row为" + common.toJson(row))
            var insert_map=common.hashMap()
            insert_map.putAll(row);
            item_list.add(insert_map)
        }
    } else if (row.order_type.indexOf("国际")>=0) {
        /*//报价形式
        if (!common.isNullOrEmpty(row.quotation_form)) {
            if (row.quotation_form == '招标' || row.quotation_form == '议价' || row.quotation_form == '船约') {
                row.quotation_form = (row.quotation_form == '招标') ? "1" : ((row.quotation_form == '议价') ? "6" : "7")
            } else {
                throw '国际报价形式只能为船约/招标/议价'
            }
        }
        //销售区域
        if (!common.isNullOrEmpty(row.sales_area)) {
            var check_list = common.arrayList();
            if (!check_map.sales_area) {
                //没有此类数据
                check_map.sales_area = $.queryService.select("choice").eq("category", "support_sales_area").findAll();
            }
            check_list = check_map.sales_area;
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].value == row.sales_area) {
                    check_flag = false;
                    break;
                }
            }
            if (check_flag) {
                throw '填写了无效的销售区域:' + row.sales_area
            }
        } else {
            throw '销售区域为空'
        }
        //产品型号
        if (!common.isNullOrEmpty(row.module_type)) {
            var check_list = common.arrayList();
            if (!check_map.module_type) {
                //没有此类数据
                check_map.module_type = $.queryService.select("choice").eq("category", "support_module_type").findAll();
            }
            check_list = check_map.module_type;
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].value == row.module_type) {
                    check_flag = false;
                    break;
                }
            }
            if (check_flag) {
                throw '填写了无效的产品型号:' + row.module_type
            }
        } else {
            throw '产品型号为空'
        }
        //贸易条款
        if (!common.isNullOrEmpty(row.inco_term_gid)) {
            var check_list = common.arrayList();
            if (!check_map.inco_term_gid) {
                //没有此类数据
                check_map.inco_term_gid = $.queryService.select("inco_term").findAll();
            }
            check_list = check_map.inco_term_gid;
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].inco_term_gid == row.inco_term_gid) {
                    check_flag = false;
                    break;
                }
            }
            if (check_flag) {
                throw '填写了无效的贸易条款:' + row.inco_term_gid
            }
        } else {
            throw '贸易条款为空'
        }
        //运输方式
        if (!common.isNullOrEmpty(row.transport_mode)) {
            var check_list = common.arrayList();
            if (!check_map.transport_mode) {
                //没有此类数据
                check_map.transport_mode = $.queryService.select("choice").eq("category", "support_oversea_transport_type").findAll();
            }
            check_list = check_map.transport_mode;
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].value == row.transport_mode) {
                    check_flag = false;
                    break;
                }
            }
            if (check_flag) {
                throw '运输方式填写错误:' + row.transport_mode
            }
        } else {
            throw '运输方式为空'
        }
        //多式联运
        if (!common.isNullOrEmpty(row.multimodal_transport)) {
            var check_list = common.arrayList();
            if (!check_map.multimodal_transport) {
                //没有此类数据
                check_map.multimodal_transport = $.queryService.select("choice").eq("category", "tms_multimodal_transport").findAll();
            }
            check_list = check_map.multimodal_transport;
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].value == row.multimodal_transport) {
                    check_flag = false;
                    break;
                }
            }
            if (check_flag) {
                throw '多式联运填写错误:' + row.multimodal_transport
            }
        } else {
            throw '多式联运为空'
        }
        //业务类型
        if (common.isNullOrEmpty(row.business_type)) {
            throw '业务类型为空'
        } else {
            var check_list = common.arrayList();
            if (!check_map.inland_business_type) {
                //没有此类数据
                check_map.inland_business_type = $.queryService.select("choice").eq("category", "tms_oversea_business_type").findAll();
            }
            check_list = check_map.inland_business_type;
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].value == row.business_type) {
                    check_flag = false;
                    break;
                }
            }
            if (check_flag) {
                throw '业务类型填写错误:' + row.business_type
            }
        }
        //箱型
        if (common.isNullOrEmpty(row.equipment_group_xid)) {
            throw '箱型为空'
        } else {
            //箱型基础数据校验
            var check_list = common.arrayList();
            if (!check_map[row.equipment_group_xid]) {
                //没有此类数据
                check_map[row.equipment_group_xid] = $.queryService.select("equipment_groupQuery").eq("equipment_group_xid", row.equipment_group_xid).findAll();
            }
            check_list = check_map[row.equipment_group_xid];
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].equipment_group_xid == row.equipment_group_xid) {
                    row.equipment_group_gid = check_list[n].equipment_group_gid
                    check_flag = false;
                    break;
                }
            }
            if (check_flag) {
                throw '填写了无效的箱型:' + row.equipment_group_xid
            }
        }
        //箱量
        if (common.isNullOrEmpty(row.vehicle_demand)) {
            throw '箱量为空'
        } else if (isNaN(row.vehicle_demand)) {
            throw '箱量必须为数字'
        }
        //提单号
        if (common.isNullOrEmpty(row.bl_no)) {
            throw '提单号为空'
        }
        //母船起运港
        if (common.isNullOrEmpty(row.pol)) {
            throw '起运港为空'
        } else {
            var check_list = common.arrayList();
            if (!check_map[row.pol]) {
                //没有此类数据
                check_map[row.pol] = $.queryService.select("tms_port_query").eq("location_xid", row.pol).eq("is_active","Y").findAll();
            }
            check_list = check_map[row.pol];
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].location_xid == row.pol) {
                    row.pol_gid = check_list[n].location_gid
                    check_flag = false;
                    break;
                }
            }
            if (check_flag) {
                throw '填写了无效的起运港:' + row.pol
            }
        }
        //母船目的港
        if ((row.inco_term_gid.indexOf("C") == 0 || row.inco_term_gid.indexOf("D") == 0) && common.isNullOrEmpty(row.pod)) {
            throw '目的港为空'
        } else if (!common.isNullOrEmpty(row.pod)) {
            var check_list = common.arrayList();
            if (!check_map[row.pod]) {
                //没有此类数据
                check_map[row.pod] = $.queryService.select("tms_port_query").eq("location_xid", row.pod).eq("is_active","Y").findAll();
            }
            check_list = check_map[row.pod];
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].location_xid == row.pod) {
                    row.pod_gid = check_list[n].location_gid
                    row.service = check_list[n].zone1
                    if (common.isNullOrEmpty(row.dest_location_xid)) {
                        //目的地为空时取目的港的值
                        row.dest_location_xid = check_list[n].location_xid
                        row.dest_location_gid = check_list[n].location_gid
                        row.dest_location_address = check_list[n].description
                        row.dest_location_contact = check_list[n].attribute2
                        row.dest_location_phone = check_list[n].attribute3
                        row.dest_location_city = check_list[n].city
                    }
                    check_flag = false;
                    break;
                }
            }
            if (check_flag) {
                throw '填写了无效的目的港:' + row.pod
            }
        }
        //目的地
        if (!common.isNullOrEmpty(row.dest_location_xid)) {
            var check_list = common.arrayList();
            if (!check_map[row.dest_location_xid]) {
                //没有此类数据
                check_map[row.dest_location_xid] = $.queryService.select("tms_transportation_query").eq("location_xid", row.dest_location_xid).eq("is_active","Y").findAll();
            }
            check_list = check_map[row.dest_location_xid];
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].location_xid == row.dest_location_xid) {
                    row.dest_location_gid = check_list[n].location_gid
                    row.dest_location_address = check_list[n].description
                    row.dest_location_contact = check_list[n].attribute2
                    row.dest_location_phone = check_list[n].attribute3
                    row.dest_location_city = check_list[n].city
                    check_flag = false;
                    break;
                }
            }
            if (check_flag) {
                throw '填写了无效的收货地点:' + row.dest_location_xid
            }
        }
        //国际订单导入匹配费率
        var flag = common.isNullOrEmpty(row.servprov_xid) ? true : false
        //不为F贸易条款时才匹配费率
        if (row.equipment_group_xid == 'AIR' || row.equipment_group_xid == 'LCL') {
            //只匹配海运费
            common.ocean_rate_mate($, row, flag, check_map,"import")
        } else if(row.inco_term_gid.indexOf("F") == 0){
            common.road_rate_mate($, row, check_map, flag)
        } else {
            //三种费率都匹配
            common.road_rate_mate($, row, check_map, flag)
            common.ocean_rate_mate($, row, flag, check_map,"import")
            common.local_charge_rate_mate($, row, false, check_map)
        }
        logmsg("====row的值为" + common.toJson(row))
        //按照箱量,生成对应条数的订单数据
        logmsg("=====箱量为" + row.vehicle_demand)
        for (var k = 0; k < row.vehicle_demand; k++) {
            logmsg("======k为" + k + "时row为" + common.toJson(row))
            item_list.add(row)
        }*/
    }
    return item_list
}
//订单导入公共方法
common.tm_common_check_or_import = function ($, row, check_map) {
    //销售类型
    /*if (common.isNullOrEmpty(row.channel)) {
        throw '销售类型为空'
    } else {
        var channel_check_list = common.arrayList();
        if (!check_map.support_sales_type) {
            // check_map里没有订单类型校验数据
            check_map.support_sales_type = $.queryService.select("choice").eq("category", "channel_tbu").findAll();
        }
        channel_check_list = check_map.support_sales_type;
        var check_flag = true;
        for (var n = 0; n < channel_check_list.length; n++) {
            if (channel_check_list[n].value == row.channel) {
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '销售类型填写错误' + row.channel
        } else {
            row.channel = row.channel.toUpperCase()
        }
    }*/
    //结算公司
    if (common.isNullOrEmpty(row.clearing_company)) {
        if (!check_map["默认结算公司"]) {
            //没有此类数据
            check_map["默认结算公司"] = $.queryService.select("md_base_data").eq("query_type","DEFAULT_CLEARING_COMPANY").findAll();
        }
        row.clearing_company = check_map["默认结算公司"][0].des
    } else {
        var check_list = common.arrayList();
        if (!check_map.erp_id) {
            //没有此类数据
            check_map.erp_id = $.queryService.select("md_clearing_company_query").findAll();
        }
        check_list = check_map.erp_id;
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].code == row.clearing_company) {
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '填写了无效的结算公司:' + row.clearing_company
        }
    }
    //放货时间
    if (common.isNullOrEmpty(row.arrange_date)) {
        throw '放货时间不能为空'
    }
    //预计提货时间
    if (common.isNullOrEmpty(row.early_pickup_date)) {
        throw '预计提货时间不能为空'
    }
    //项目容量
    if (!common.isNullOrEmpty(row.total_mw) && isNaN(row.total_mw)) {
        throw '项目容量必须为数字'
    }
    //项目编号
    if (!common.isNullOrEmpty(row.project_code)) {
        var check_list = common.arrayList();
        if (!check_map[row.project_code]) {
            //没有此类数据
            check_map[row.project_code] = $.queryService.select("md_project").eq("project_code", row.project_code).findAll();
        }
        check_list = check_map[row.project_code];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].project_code == row.project_code) {
                row.project_name = common.isNullOrEmpty(check_list[n].description) ? check_list[n].project_name : check_list[n].description
                row.project_id=check_list[n].id
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '填写了无效的项目:' + row.project_code
        }
    }
    //提货地点
    if (!common.isNullOrEmpty(row.source_location_name)) {
        var check_list = common.arrayList();
        if (!check_map[row.source_location_name]) {
            //没有此类数据
            check_map[row.source_location_name] = $.queryService.select("md_location").eq("name", row.source_location_name).findAll();
        }
        check_list = check_map[row.source_location_name];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].name == row.source_location_name) {
                row.source_location_id = check_list[n].id
                row.source_location_postal = check_list[n].postal_code
                row.source_location_country = check_list[n].country
                row.source_location_province = check_list[n].province
                row.source_location_city = check_list[n].city
                row.source_location_district = check_list[n].district
                row.source_location_description = check_list[n].description
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '填写了无效的提货地点:' + row.source_location_name
        }
    } else {
        throw '提货地点为空'
    }
    //成本中心、eflow号
    if (common.isNullOrEmpty(row.cost_center)) {
        if (common.isNullOrEmpty(row.eflow)) {
            //业务类型判断
            var check_list2 = common.arrayList();
            if (!check_map["业务类型预算号"]) {
                //没有此类数据
                check_map["业务类型预算号"] = $.queryService.select("md_base_data").eq("query_type", "BUSINESS_TYPE_TO_ERP_TYPE").findAll();
            }
            check_list2 = check_map["业务类型预算号"];
            var check_flag2 = true;
            for (var m = 0; m < check_list2.length; m++) {
                if (check_list2[m].sou1 == row.business_type) {
                    row.cost_center = check_list2[m].sou3
                    var check_list = common.arrayList();
                    if (!check_map["成本中心属性"]) {
                        //没有此类数据
                        check_map["成本中心属性"] = $.queryService.select("md_base_data").eq("query_type", "COST_CENTER_TO_CC_TYPE").eq("execute_bu","TBU").findAll();
                    }
                    check_list = check_map["成本中心属性"];
                    var check_flag = true;
                    for (var n = 0; n < check_list.length; n++) {
                        if (check_list[n].sou1 == row.cost_center) {
                            row.cost_center_attribute = check_list[0].des
                            check_flag = false;
                            break;
                        }
                    }
                    if (check_flag) {
                        throw '成本中心:' + row.cost_center + "未维护成本中心属性"
                    }
                    check_flag2 = false;
                    break;
                }
            }
            if (check_flag2) {
                if (!check_map["默认成本中心"]) {
                    //没有此类数据
                    check_map["默认成本中心"] = $.queryService.select("md_base_data").eq("query_type", "DEFAULT_COST_CENTER").eq("execute_bu","TBU").eq("sou1",row.business_type).findAll();
                }
                logmsg("===默认成本中心属性为"+check_map["默认成本中心"][0].des)
                row.cost_center = check_map["默认成本中心"][0].des
                var check_list = common.arrayList();
                if (!check_map["成本中心属性"]) {
                    //没有此类数据
                    check_map["成本中心属性"] = $.queryService.select("md_base_data").eq("query_type", "COST_CENTER_TO_CC_TYPE").findAll();
                }
                check_list = check_map["成本中心属性"];
                var check_flag = true;
                for (var n = 0; n < check_list.length; n++) {
                    if (check_list[n].sou1 == row.cost_center) {
                        row.cost_center_attribute = check_list[0].des
                        check_flag = false;
                        break;
                    }
                }
                if (check_flag) {
                    throw '未维护成本中心为'+row.cost_center+'的成本中心属性'
                }
            }
        } else {
            //使用eflow号匹配成本中心
            /*var check_eflowto_cost_sql = "SELECT COST_CENTER_CODE des from TRI_VW_OTM_DOMESTICTRANSAPP WHERE TASK_ID = trim('" + row.eflow + "')";
            var check_eflowto_cost_list = $.queryService.jdbcTemplate.queryForList(check_eflowto_cost_sql);
            if(check_eflowto_cost_list.size()<=0){
                check_eflowto_cost_sql = "SELECT COST_CENTER_CODE des from TRI_VW_OTM_OUTSIDE_OEMTRANSAPP WHERE TASK_ID = trim('" + row.eflow + "')";
                check_eflowto_cost_list = $.queryService.jdbcTemplate.queryForList(check_eflowto_cost_sql);
            }
            if (check_eflowto_cost_list.size() > 0) {
                row.cost_center = check_eflowto_cost_list[0].des;
                var check_list = common.arrayList();
                if (!check_map["成本中心属性"]) {
                    //没有此类数据
                    check_map["成本中心属性"] = $.queryService.select("tms_base_model").isNull("is_active").eq("query_type", "COST_CENTER_TO_CC_TYPE").findAll();
                }
                check_list = check_map["成本中心属性"];
                var check_flag = true;
                for (var n = 0; n < check_list.length; n++) {
                    if (check_list[n].sou1 == row.cost_center) {
                        row.cost_center_attribute = check_list[0].des
                        check_flag = false;
                        break;
                    }
                }
                if (check_flag) {
                    throw 'eflow号填写有误:' + row.eflow
                }
            } else {
                throw 'eflow号:' + row.eflow + "没有匹配的成本中心"
            }*/
        }
    } else {
        //成本中心基础数据存在校验
        var check_list = common.arrayList();
        if (!check_map["成本中心属性"]) {
            //没有此类数据
            check_map["成本中心属性"] = $.queryService.select("md_base_data").eq("query_type", "COST_CENTER_TO_CC_TYPE").findAll();
        }
        logmsg("====check_map2为" + common.toJson(check_map))
        check_list = check_map["成本中心属性"];
        logmsg("====check_list为" + common.toJson(check_list))
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].sou1 == row.cost_center) {
                row.cost_center_attribute = check_list[0].des
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '填写了无效的成本中心:' + row.cost_center
        }
    }
    //承运商
    if (!common.isNullOrEmpty(row.carrier)) {
        var check_list = common.arrayList();
        if (!check_map[row.carrier]) {
            //没有此类数据
            check_map[row.carrier] = $.queryService.select("md_carrier_query").eq("name", row.carrier).findAll();
        }
        check_list = check_map[row.carrier];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].name == row.carrier) {
                row.carrier_id = check_list[n].id
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '填写了无效的承运商:' + row.carrier
        }
    }
    //预算号
    if (common.isNullOrEmpty(row.budget_number)) {
        //先根据BUSINESS_TYPE_TO_ERP_TYPE业务类型匹配
        var check_list = common.arrayList();
        if (!check_map["BUSINESS_TYPE_TO_ERP_TYPE"]) {
            //没有此类数据
            check_map["BUSINESS_TYPE_TO_ERP_TYPE"] = $.queryService.select("md_base_data").eq("query_type", "BUSINESS_TYPE_TO_ERP_TYPE").findAll("sou1", "des");
        }
        check_list = check_map["BUSINESS_TYPE_TO_ERP_TYPE"];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].sou1 == row.business_type) {
                row.budget_number = check_list[n].des
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            //匹配不到使用BUSINESS_TYPE_TO_PROJECT_ERP_TYPE类型中的业务类型匹配
            check_list = common.arrayList();
            if (!check_map["BUSINESS_TYPE_TO_PROJECT_ERP_TYPE"]) {
                //没有此类数据
                check_map["BUSINESS_TYPE_TO_PROJECT_ERP_TYPE"] = $.queryService.select("md_base_data").eq("query_type", "BUSINESS_TYPE_TO_PROJECT_ERP_TYPE").findAll("des");
            }
            check_list = check_map["BUSINESS_TYPE_TO_PROJECT_ERP_TYPE"];
            for (var m = 0; m < check_list.length; m++) {
                if (check_list[m].des == row.business_type) {
                    if (!common.isNullOrEmpty(row.project_code)) {
                        row.budget_number = "TCZ_" + row.project_code + "_F"
                    }
                    break;
                }
            }
        }
    }
    //产品供应商
    if (!common.isNullOrEmpty(row.supplier_name)) {
        var check_list = common.arrayList();
        if (!check_map[row.supplier_name]) {
            //没有此类数据
            check_map[row.supplier_name] = $.queryService.select("md_supplier_query").eq("name", row.supplier_name).findAll();
        }
        check_list = check_map[row.supplier_name];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].name == row.supplier_name) {
                row.supplier_name = check_list[n].name
                row.supplier_id = check_list[n].id
                row.supplier_full_name = check_list[n].full_name
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '填写了无效的产品供应商:' + row.supplier_name
        }
    }
}