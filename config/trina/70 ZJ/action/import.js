function logmsg(msg) {
    common.getLogger("**********import.js**********").info(msg);
}

var Collectors = Java.type("java.util.stream.Collectors");

//判断数字是否未填
function scpStrIsNullOrEmpty(str) {
    if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
        return true;
    } else {
        return false;
    }
}

//支架国内订单导入功能
actions.tms_inland_order_release_import = function ($, ns, request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    logmsg("=====国内订单导入数据为" + common.toJson(rows))
    var row;
    var message = '';
    var check_map = common.hashMap()
    if(rows.size()<=0){
        throw '导入文件为空或者模板错误,请检查'
    }
    //先校验此次导入的委托书号不能和库里已有的重复
    common.check_bl_no_repeat($, rows, check_map)
    for (var i = 0; i < rows.length; i++) {
        row = rows[i].header
        var flag = true
        //校验参数
        try {
            var list = common.check_tms_order_release_import($, row, '国内支架', check_map)
            logmsg("=====生成的列表为" + common.toJson(list))
        } catch (e) {
            message += "第" + (i + 2) + "行数据中" + e + ";"
            flag = false
        }
        if (flag) {
            list.forEach(function (item) {
                var curvalue = common.getCurvalue($);
                logmsg("=-===每一条数据为" + common.toJson(item))
                var order_release_xid = common.getYyMmDd($) + common.PrefixInteger(curvalue, 5);
                common.setCurvalue($, curvalue);
                logmsg("=======order_release_xid为" + order_release_xid)
                item.order_release_xid = order_release_xid;
                item.order_release_gid = "TRINA." + order_release_xid;
                $.queryService.insert("tms_order_release", item)
            })
            //按照提单号分组
            var bl_no_map = list.stream().collect(Collectors.groupingBy(function (row) {
                return row.bl_no
            }));
            bl_no_map.forEach(function (key, list) {
                var order_release_gid_list = common.arrayList()
                list.forEach(function (item) {
                    order_release_gid_list.add(item.order_release_gid)
                })
                var is_rate_bs_list = $.queryService.select("tms_order_release").eq("bl_no", key).notIn("order_release_gid", order_release_gid_list).findAll("is_rate_bs")
                if (is_rate_bs_list.length <= 0) {
                    $.queryService.createUpdate("tms_order_release").eq("order_release_gid", list[0].order_release_gid)
                        .set("is_rate_bs", "1").update()
                } else {
                    var flag = true
                    is_rate_bs_list.forEach(function (rate_bs) {
                        if (rate_bs.is_rate_bs == "1") {
                            flag = false
                        }
                    })
                    if (flag) {
                        $.queryService.createUpdate("tms_order_release").eq("order_release_gid", list[0].order_release_gid)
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
//支架国际订单导入功能
actions.tms_oversea_order_release_import = function ($, ns, request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    logmsg("=====国际订单导入数据为" + common.toJson(rows))
    var row;
    var message = '';
    var check_map = common.hashMap()
    if(rows.size()<=0){
        throw '导入文件为空或者模板错误,请检查'
    }
    for (var i = 0; i < rows.length; i++) {
        row = rows[i].header
        var flag = true
        //校验参数
        try {
            //港口字段先转成大写
            common.tms_or_to_upperCase($,row)
            //信息校验
            var list = common.check_tms_order_release_import($, row, '国际支架', check_map)
            logmsg("=====生成的列表为" + common.toJson(list))
        } catch (e) {
            message += "第" + (i + 2) + "行数据中" + e + ";"
            flag = false
        }
        if (flag) {
            list.forEach(function (item) {
                var curvalue = common.getCurvalue($);
                logmsg("=-===每一条数据为" + common.toJson(item))
                var order_release_xid = common.getYyMmDd($) + common.PrefixInteger(curvalue, 5);
                common.setCurvalue($, curvalue);
                logmsg("=======order_release_xid为" + order_release_xid)
                item.order_release_xid = order_release_xid;
                item.order_release_gid = "TRINA." + order_release_xid;
                $.queryService.insert("tms_order_release", item)
            })
            //按照提单号分组
            var bl_no_map = list.stream().collect(Collectors.groupingBy(function (row) {
                return row.bl_no
            }));
            bl_no_map.forEach(function (key, list) {
                var order_release_gid_list = common.arrayList()
                list.forEach(function (item) {
                    order_release_gid_list.add(item.order_release_gid)
                })
                var is_rate_bs_list = $.queryService.select("tms_order_release").eq("bl_no", key).notIn("order_release_gid", order_release_gid_list).findAll("is_rate_bs")
                if (is_rate_bs_list.length <= 0) {
                    $.queryService.createUpdate("tms_order_release").eq("order_release_gid", list[0].order_release_gid)
                        .set("is_rate_bs", "1").update()
                } else {
                    var flag = true
                    is_rate_bs_list.forEach(function (rate_bs) {
                        if (rate_bs.is_rate_bs == "1") {
                            flag = false
                        }
                    })
                    if (flag) {
                        $.queryService.createUpdate("tms_order_release").eq("order_release_gid", list[0].order_release_gid)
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
//校验数据是否正确
common.check_tms_order_release_import = function ($, row, order_type, check_map) {
    var item_list = common.arrayList()
    row.put("order_type", order_type)
    //共同校验
    common.common_check_or_import($, row, check_map)

    if (order_type == '国内支架') {
        //报价方式
        if (!common.isNullOrEmpty(row.quotation_form)) {
            if (row.quotation_form == '招标' || row.quotation_form == '议价') {
                row.quotation_form = (row.quotation_form == '招标') ? "1" : "6"
            } else {
                throw '国内报价形式只能为招标或议价'
            }
        }

        //收货地点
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
                check_map.inland_business_type = $.queryService.select("choice").eq("category", "tms_inland_business_type").findAll();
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
        //货物信息
        if (common.isNullOrEmpty(row.goods_info)) {
            throw '货物信息为空'
        }
        //车型
        if (common.isNullOrEmpty(row.equipment_group_xid)) {
            throw '车型为空'
        } else {
            //基础数据校验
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
            if (check_flag || row.equipment_group_xid.indexOf("飞翼车")>=0) {
                throw '填写了无效的车型:' + row.equipment_group_xid
            }
        }
        //运输方式
        if (!common.isNullOrEmpty(row.transport_mode)) {
            var check_list = common.arrayList();
            if (!check_map.transport_mode) {
                //没有此类数据
                check_map.transport_mode = $.queryService.select("choice").eq("category", "support_inland_transport_type").findAll();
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
        //项目经理确认
        if (!common.isNullOrEmpty(row.project_manager)){
            //项目经理不为空时
           var manage_list= $.queryService.select("choice").eq("category", "user_id").eq("label",row.project_manager).findAll("value");
           if (manage_list.length){
               row.project_manager=manage_list[0].value
           }else {
               //使用姓名查不到使用工号查
               manage_list= $.queryService.select("choice").eq("category", "user_id").eq("value","TRINA."+row.project_manager).findAll("value");
               if (manage_list.length){
                   row.project_manager=manage_list[0].value
               }else{
                   throw '填写了无效的项目经理:' + row.project_manager
               }
           }
        }
        //国内费率匹配
        common.inland_rate_mate($, row, check_map, false)
        //按照车辆数,生成对应条数的订单数据
        logmsg("=====车辆需求数量为" + row.vehicle_demand)
        if (common.isNullOrEmpty(row.vehicle_demand)) {
            row.vehicle_demand = 1
        }
        for (var j = 0; j < row.vehicle_demand; j++) {
            logmsg("======j为" + j + "时row为" + common.toJson(row))
            item_list.add(row)
        }
    } else if (order_type == '国际支架') {
        //报价形式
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
        }
    }
    return item_list
}
//订单导入公共方法
common.common_check_or_import = function ($, row, check_map) {
    //销售类型
    if (common.isNullOrEmpty(row.channel)) {
        throw '销售类型为空'
    } else {
        var channel_check_list = common.arrayList();
        if (!check_map.support_sales_type) {
            // check_map里没有订单类型校验数据
            check_map.support_sales_type = $.queryService.select("choice").eq("category", "support_sales_type").findAll();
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
    }
    //结算公司
    if (common.isNullOrEmpty(row.clearing_company)) {
        if (!check_map["默认结算公司"]) {
            //没有此类数据
            check_map["默认结算公司"] = $.queryService.select("tms_base_model").isNull("is_active").eq("query_type","DEFAULT_CLEARING_COMPANY").findAll();
        }
        row.clearing_company = check_map["默认结算公司"][0].des
    } else {
        var check_list = common.arrayList();
        if (!check_map.erp_id) {
            //没有此类数据
            check_map.erp_id = $.queryService.select("erp_id").findAll();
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
    if (!common.isNullOrEmpty(row.project_id)) {
        var check_list = common.arrayList();
        if (!check_map[row.project_id]) {
            //没有此类数据
            check_map[row.project_id] = $.queryService.select("project").eq("project_code", row.project_id).findAll();
        }
        check_list = check_map[row.project_id];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].project_code == row.project_id) {
                row.project_name = common.isNullOrEmpty(check_list[n].description) ? check_list[n].project_name : check_list[n].description
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '填写了无效的项目:' + row.project_id
        }
    }
    //提货地点
    if (!common.isNullOrEmpty(row.source_location_xid)) {
        var check_list = common.arrayList();
        if (!check_map[row.source_location_xid]) {
            //没有此类数据
            check_map[row.source_location_xid] = $.queryService.select("tms_transportation_query").eq("location_xid", row.source_location_xid).eq("is_active","Y").findAll();
        }
        check_list = check_map[row.source_location_xid];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].location_xid == row.source_location_xid) {
                row.source_location_gid = check_list[n].location_gid
                row.source_location_address = check_list[n].description
                row.source_location_contact = check_list[n].attribute2
                row.source_location_phone = check_list[n].attribute3
                row.source_location_city = check_list[n].city
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '填写了无效的提货地点:' + row.source_location_xid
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
                check_map["业务类型预算号"] = $.queryService.select("tms_base_model").isNull("is_active").eq("query_type", "BUSINESS_TYPE_TO_ERP_TYPE").findAll();
            }
            check_list2 = check_map["业务类型预算号"];
            var check_flag2 = true;
            for (var m = 0; m < check_list2.length; m++) {
                if (check_list2[m].sou1 == row.business_type) {
                    row.cost_center = check_list2[m].sou3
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
                        throw '成本中心:' + row.cost_center + "未维护成本中心属性"
                    }
                    check_flag2 = false;
                    break;
                }
            }
            if (check_flag2) {
                if (!check_map["默认成本中心"]) {
                    //没有此类数据
                    check_map["默认成本中心"] = $.queryService.select("tms_base_model").isNull("is_active").eq("query_type", "DEFAULT_COST_CENTER").findAll();
                }
                logmsg("===默认成本中心属性为"+check_map["默认成本中心"][0].des)
                row.cost_center = check_map["默认成本中心"][0].des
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
                    throw '未维护成本中心为'+row.cost_center+'的成本中心属性'
                }
            }
        } else {
            //使用eflow号匹配成本中心
            var check_eflowto_cost_sql = "SELECT COST_CENTER_CODE des from TRI_VW_OTM_DOMESTICTRANSAPP WHERE TASK_ID = trim('" + row.eflow + "')";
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
            }
        }
    } else {
        //成本中心基础数据存在校验
        var check_list = common.arrayList();
        if (!check_map["成本中心属性"]) {
            //没有此类数据
            check_map["成本中心属性"] = $.queryService.select("tms_base_model").isNull("is_active").eq("query_type", "COST_CENTER_TO_CC_TYPE").findAll();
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
    if (!common.isNullOrEmpty(row.servprov_xid)) {
        var check_list = common.arrayList();
        if (!check_map[row.servprov_xid]) {
            //没有此类数据
            check_map[row.servprov_xid] = $.queryService.select("location").eq("location_xid", row.servprov_xid).eq("is_active","Y").findAll();
        }
        check_list = check_map[row.servprov_xid];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].location_xid == row.servprov_xid) {
                row.servprov_gid = check_list[n].location_gid
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '填写了无效的承运商:' + row.servprov_xid
        }
    }/*else{
        if (row.order_type='国际支架'){
            throw '操作代理不能为空'
        }
    }*/
    //预算号
    if (common.isNullOrEmpty(row.budget_number)) {
        //先根据BUSINESS_TYPE_TO_ERP_TYPE业务类型匹配
        var check_list = common.arrayList();
        if (!check_map["BUSINESS_TYPE_TO_ERP_TYPE"]) {
            //没有此类数据
            check_map["BUSINESS_TYPE_TO_ERP_TYPE"] = $.queryService.select("tms_base_query").eq("query_type", "BUSINESS_TYPE_TO_ERP_TYPE").findAll("sou1", "des");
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
                check_map["BUSINESS_TYPE_TO_PROJECT_ERP_TYPE"] = $.queryService.select("tms_base_query").eq("query_type", "BUSINESS_TYPE_TO_PROJECT_ERP_TYPE").findAll("des");
            }
            check_list = check_map["BUSINESS_TYPE_TO_PROJECT_ERP_TYPE"];
            for (var m = 0; m < check_list.length; m++) {
                if (check_list[m].des == row.business_type) {
                    if (!common.isNullOrEmpty(row.project_id)) {
                        row.budget_number = "TCZ_" + row.project_id + "_F"
                    }
                    break;
                }
            }
        }
    }
    //产品供应商
    if (!common.isNullOrEmpty(row.supplier)) {
        var check_list = common.arrayList();
        if (!check_map[row.supplier]) {
            //没有此类数据
            check_map[row.supplier] = $.queryService.select("location").eq("attribute5", '产品供应商').eq("location_xid", row.supplier).eq("is_active","Y").findAll();
        }
        check_list = check_map[row.supplier];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].location_xid == row.supplier) {
                row.supplier_name = check_list[n].location_name
                row.supplier_gid = check_list[n].location_gid
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '填写了无效的产品供应商:' + row.supplier
        }
    }
}

//陆运调度导入功能
actions.tms_road_order_release_import = function ($, ns, request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    logmsg("=====陆运导入的信息为" + common.toJson(rows))
    var error_message = "";
    if(rows.size()<=0){
        throw '导入文件为空或者模板错误,请检查'
    }
    rows.forEach(function (row) {
        var list = common.arrayList()
        var aux = common.hashMap()
        row = row.header
        row.shipment_gid = "TRINA." + row.shipment_xid
        var item = $.queryService.select("tms_shipment").eq("shipment_gid", row.shipment_gid).find()
        row.order_release_gid = item.order_release_gid
        logmsg("====item为" + common.toJson(item))
        if (item.user_defined3_icon_gid=='TRINA.BS_CLOSED'){
            error_message += "第" + row._row_num + "行的运单:" + row.shipment_xid + "已关闭;"
        }else if (item && item.shipment_type == '1') {
            var flag = true
            //直达运单
            //判定为派车节点
            if (!common.isNullOrEmpty(row.car_no)) {
                //车牌号不为空,则认定为更新派车节点
                aux.event_code = 'truck_vehicle_dispatching'
                aux.car_no = row.car_no
                aux.driver = row.driver
                aux.driver_phone = row.driver_phone
                list.add(row)
                if (item.order_type=='国内支架' && (common.isNullOrEmpty(row.driver) || common.isNullOrEmpty(row.driver_phone))){
                    error_message += "第" + row._row_num + "行的运单:" + row.shipment_xid + "司机姓名及身份证或者司机电话为空,不能更新派车节点;"
                }else if (item.current_node != null) {
                    error_message += "第" + row._row_num + "行的运单:" + row.shipment_xid + "节点不为空,不能更新派车节点;"
                } else {
                    try {
                        common.update_tms_shipment_event($, list, aux)
                        item = $.queryService.select("tms_shipment").eq("shipment_gid", row.shipment_gid).find()
                    } catch (e) {
                        error_message += "第" + row._row_num + "行的运单:" + row.shipment_xid + e
                    }
                }
                flag = false
            } else if(item.order_type == '国内支架'){
                error_message += "第" + row._row_num + "行的运单:" + row.shipment_xid + "车牌号为空;"
            }
            if (item.order_type == '国际支架' &&!common.isNullOrEmpty(row.container_no) && !common.isNullOrEmpty(row.seal_no) && !common.isNullOrEmpty(row.lifting_empty_box_time) && !common.isNullOrEmpty(row.pick_up_location)) {
                //国际支架运单
                aux.event_code = 'empty_equipment_dispatched'
                aux.container_no = row.container_no
                aux.seal_no = row.seal_no
                aux.pick_up_location = row.pick_up_location
                aux.lifting_empty_box_time = row.lifting_empty_box_time
                if (list.size() <= 0) {
                    list.add(row)
                }
                if (item.current_node != 'truck_vehicle_dispatching') {
                    error_message += "第" + row._row_num + "行的运单:" + row.shipment_xid + "不为派车节点,不能更新已提空箱节点;"
                } else {
                    try {
                        common.update_tms_shipment_event($, list, aux)
                    } catch (e) {
                        error_message += "第" + row._row_num + "行的运单:" + row.shipment_xid + e
                    }
                }
                flag = false
            }
            if (flag) {
                error_message += "第" + row._row_num + "行的运单:" + row.shipment_xid + "车牌号为空并且箱号、封号、提空箱时间、提空箱地点之一为空;"
            }
        } else if (item && item.shipment_type == '2') {
            //拖车段运单
            var flag = true
            //判定为派车节点
            if (!common.isNullOrEmpty(row.car_no)) {
                //车牌号不为空,则认定为更新派车节点
                aux.event_code = 'truck_vehicle_dispatching'
                aux.car_no = row.car_no
                aux.driver = row.driver
                aux.driver_phone = row.driver_phone
                list.add(row)
                if (item.current_node != null) {
                    error_message += "第" + row._row_num + "行的运单:" + row.shipment_xid + "已存在节点,不能更新派车节点;"
                } else {
                    try {
                        common.update_tms_shipment_event($, list, aux)
                        item = $.queryService.select("tms_shipment").eq("shipment_gid", row.shipment_gid).find()
                    } catch (e) {
                        error_message += "第" + row._row_num + "行的运单:" + row.shipment_xid + e
                    }
                }
                flag = false
            }
            //判定为已提空箱节点
            if (!common.isNullOrEmpty(row.container_no) && !common.isNullOrEmpty(row.seal_no) && !common.isNullOrEmpty(row.lifting_empty_box_time) && !common.isNullOrEmpty(row.pick_up_location)) {
                aux.event_code = 'empty_equipment_dispatched'
                aux.container_no = row.container_no
                aux.seal_no = row.seal_no
                aux.pick_up_location = row.pick_up_location
                aux.lifting_empty_box_time = row.lifting_empty_box_time
                if (list.size() <= 0) {
                    list.add(row)
                }
                if (item.current_node != 'truck_vehicle_dispatching') {
                    error_message += "第" + row._row_num + "行的运单:" + row.shipment_xid + "不为派车节点,不能更新已提空箱节点;"
                } else {
                    try {
                        common.update_tms_shipment_event($, list, aux)
                    } catch (e) {
                        error_message += "第" + row._row_num + "行的运单:" + row.shipment_xid + e
                    }
                }
                flag = false
            }
            if (flag) {
                error_message += "第" + row._row_num + "行的运单:" + row.shipment_xid + "车牌号为空并且箱号、封号、提空箱时间、提空箱地点之一为空;"
            }

        } else if (item && (item.shipment_type == '3' || item.shipment_type == '4')) {
            error_message += "第" + row._row_num + "行的运单:" + row.shipment_xid + "类型不正确;"
        } else {
            error_message += "第" + row._row_num + "行的运单:" + row.shipment_xid + "在系统中不存在;"
        }
    })
    if (!common.isNullOrEmpty(error_message)) {
        throw error_message
    } else {
        response.message = '导入成功'
    }
}
//校验委托书号库里是否已存在
common.check_bl_no_repeat = function ($, rows, check_map) {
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
                    var sql="select DISTINCT order_release_xid from tri_tms_order_release tms join tri_tms_shipment sp ON tms.ORDER_RELEASE_GID =sp.ORDER_RELEASE_GID  WHERE sp.user_defined3_icon_gid!='TRINA.BS_CLOSED' and tms.order_type='国内支架' and tms.bl_no='"+row.bl_no+"'";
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
//字段转大写
common.tms_or_to_upperCase=function ($,row){
    if(!common.isNullOrEmpty(row.pol)){
        row.pol=row.pol.toUpperCase()
    }
    if(!common.isNullOrEmpty(row.pod)){
        row.pod=row.pod.toUpperCase()
    }
}
