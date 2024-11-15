function logmsg(msg) {
    common.getLogger("**********tm_order_base_common.js**********").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
//基础订单-退回发货通知
actions.tmObReturnToSa = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var shipping_advice_id_map = common.hashMap(); //用于记录涉及到的发货通知gid

    // 1、循环基础订单
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var args=[row.order_base_no]
        if((row.booking_status=='unbooking') && (row.status=='release_cancel' || row.status=='new')){
            var bl_event_list=$.queryService.select("tm_bl_event").eq("order_base_id",row.id).orderBy("insert_date","DESC").findAll("bl_event_code");
            if (bl_event_list.length>0){
                for (var j = 0; j < bl_event_list.length; j++) {
                    if(bl_event_list[j].bl_event_code=='booking_commission'){
                        throw row.order_base_no+$.getProject().getMessageSourceAccessor().getMessage("response.tmObReturnToSa.booking_commission_already");
                    }else if(bl_event_list[j].bl_event_code=='booking_cancel'){
                        break;
                    }
                }
            }
        }else {
            throw row.order_base_no+$.getProject().getMessageSourceAccessor().getMessage("response.tmObReturnToSa.booking_or_grant");
        }
        // 2、查询对应基础订单明细
        var linesData = $.queryService.select("tm_order_base_line").eq("order_base_id",row.id).findAll();
        if (linesData.size() > 0) {
            // 3、循环基础订单明细
            for (var j = 0; j < linesData.length; j++) {
                // 4、分别回退至发货通知明细
                var sal_item=$.queryService.select("tm_scp_shipping_advice_line").eq("id",linesData[j].shipping_advice_line_id).findAll()[0]
                sal_item.put("released_qty",sal_item.released_qty-sal_item.qty)
                sal_item.put("unreleased_qty",sal_item.unreleased_qty+sal_item.qty)
                sal_item.put("released_pallets",sal_item.released_pallets-sal_item.pallets)
                sal_item.put("unreleased_pallets",sal_item.unreleased_pallets+sal_item.pallets)
                $.queryService.update("tm_scp_shipping_advice_line",sal_item,"released_qty","unreleased_qty","released_pallets","unreleased_pallets");

                // 5、记录发货通知gid
                if (!shipping_advice_id_map[linesData[j].shipping_advice_id]) {
                    shipping_advice_id_map[linesData[j].shipping_advice_id] = linesData[j].shipping_advice_id;
                }
            }
        }else {
            throw row.order_base_no+$.getProject().getMessageSourceAccessor().getMessage("response.tmObReturnToSa.no_line_data");
        }
        // 6、、删除基础订单及明细
        $.queryService.delete("tm_order_base").eq("id",row.id).execute();
        $.queryService.delete("tm_order_base_line").eq("order_base_id",row.id).execute();
    }

    // 7、循环记录的发货通知gid，更新对应发放数量及状态
    for (var key in shipping_advice_id_map) {
        var shipping_advice_id = shipping_advice_id_map.get(key);
        var qty_list=$.queryService.select("tm_scp_shipping_advice_line_query").eq("shipping_advice_id",shipping_advice_id).findAll("released_qty","unreleased_qty","qty","released_pallets","unreleased_pallets","pallets");
        var released_sum=0
        var unreleased_sum=0
        var released_sum1=0
        var unreleased_sum1=0
        qty_list.forEach(function (item){
            released_sum+=item.released_qty
            unreleased_sum+=item.unreleased_qty
            released_sum1+=item.released_pallets
            unreleased_sum1+=item.unreleased_pallets
        })
        if (scpStrIsNullOrEmpty(released_sum==null?null:released_sum.toString())) {
            //发放总数为0或为空-取消发放/未发放
            $.queryService.createUpdate("tm_scp_shipping_advice").eq("id",shipping_advice_id).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("released_pallets",released_sum1).set("unreleased_pallets",unreleased_sum1).set("status","release_cancel").update();
        }else {
            //发放总数不为0或不为空-部分发放
            $.queryService.createUpdate("tm_scp_shipping_advice").eq("id",shipping_advice_id).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("released_pallets",released_sum1).set("unreleased_pallets",unreleased_sum1).set("status","partial_released").update();
        }
    }

    // 8、返回信息
    response.code = "none";
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tmObReturnToSa.success");
}
//判断数字是否未填
function scpStrIsNullOrEmpty(str) {
    if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
        return true;
    }else {
        return false;
    }
}

//基础订单-生成订舱委托单打开panel
actions.tm_ob_open_booking_order = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows.length==1?rows[0]:common.hashMap(
        "ori_serv",null,
        "carrier",null,
        "require_etd",null,
        "require_eta",null,
        "destination_port_free_date",null,
        "booking_remark",null,
        "_TX_CODE","I"
    )
    var ob_id_list=common.arrayList()
    rows.forEach(function (row) {
        ob_id_list.add(row.id)
        row._TX_CODE="I"
    })
    var box_volume_lines=$.queryService.select("tm_box_volume_line").in("order_base_id",ob_id_list).findAll("container_mode","container_quantity","order_base_id")
    box_volume_lines.forEach(function (box) {
        box._TX_CODE="I"
    })
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        "name": "testData",
        'value': {
            rows: box_volume_lines
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'generate_booking_del1.showDialog',
        'rawEventData': 'data'
    }))
    var map1 = {
        'name': 'generate_booking_del',
        'value': row
    };
    response.appendData(map1);
    response.appendCode('dataset');
}

//基础订单--生成订舱委托单-确认
actions.tm_ob_generate_booking_submit = function($,namespace, request, response) {

    var aux1 = request.body.aux;
    var rows = aux1.rows; //选中的基础订单
    var box_volume_lines = aux1.testData.rows
    var aux = aux1.generate_booking_del

    var ob_id_list = common.arrayList();
    var operate_log_list=common.arrayList()
    // 0、校验
    for (var i = 0; i < rows.length; i++) {
        if (scpStrIsNullOrEmpty(rows[i].transport_mode)) {
            throw  $.getProject().getMessageSourceAccessor().getMessage("response.tm_ob_generate_booking_submit.trans_mode_not_empty");
        }
        if (rows[i].order_type != rows[0].order_type) {
            throw  $.getProject().getMessageSourceAccessor().getMessage("response.tm_ob_generate_booking_submit.diff_order_type");
        }
        ob_id_list.add(rows[i].id);
        var booking_operate_log=common.hashMap(
            "type","生成订舱委托",
            "order_base_no",rows[i].order_base_no,
            "carrier",aux.carrier,
            "require_etd",aux.require_etd,
            "require_eta",aux.require_eta,
            "f_eta",aux.f_eta,
            "f_etd",aux.f_etd,
            "destination_port_free_date",aux.destination_port_free_date,
            "booking_remark",aux.booking_remark
        )
        operate_log_list.add(booking_operate_log)
    }
    if (operate_log_list.length){
        $.queryService.batchInsert("ob_booking_operate_log",operate_log_list)
    }
    if(box_volume_lines.length){
        var insert_box_volume_list=common.arrayList()
        box_volume_lines.forEach(function (box_volume) {
            rows.forEach(function (row) {
                if(common.isNullOrEmpty(box_volume.order_base_id)){
                    var map=common.hashMap()
                    map.put("order_base_id",row.order_base_id)
                    map.put("container_mode",box_volume.container_mode)
                    map.put("container_quantity",box_volume.container_quantity)
                    insert_box_volume_list.add(map)
                }
            })
        })
        $.queryService.batchInsert("tm_box_volume_line", insert_box_volume_list);
    }
    // 1、更新货代和要求信息及订舱状态
    $.queryService.createUpdate("tm_order_base").in("id",ob_id_list)
        .set("carrier_id",aux.carrier_id)
        .set("carrier",aux.carrier)
        .set("require_etd",aux.require_etd)
        .set("require_eta",aux.require_eta)
        .set("f_etd",aux.f_etd)
        .set("f_eta",aux.f_eta)
        .set("destination_port_free_date",aux.destination_port_free_date)
        .set("booking_remark",aux.booking_remark)
        .set("booking_commission_date",common.now())
        .set("booking_status","booking_commission")
        .set("current_node","booking_commission")
        .update();
    //调用订舱委托同步接口
    //common.build_booking_commission_jsonObject($,rows,aux)

    // 2、插入节点事件
    var insert_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var bl_event_map = common.hashMap();
        bl_event_map.put("bl_event_code","booking_commission"); //发起订舱委托
        bl_event_map.put("bl_event_code_simple","booking_commission"); //节点名称
        bl_event_map.put("event_date",common.now());  //要求船期
        bl_event_map.put("fob",aux.carrier);  //fob
        bl_event_map.put("fob_code",aux.carrier_id);  //fob
        bl_event_map.put("port_of_source_location_name",row.port_of_source_location_name);  //起运港
        bl_event_map.put("port_of_source_location_id",row.port_of_source_location_id);  //起运港id
        bl_event_map.put("port_of_dest_location_name",row.port_of_dest_location_name);  //目的港
        bl_event_map.put("port_of_dest_location_id",row.port_of_dest_location_id);  //目的港id
        bl_event_map.put("require_etd",aux.require_etd);  //预计开船时间
        bl_event_map.put("require_eta",aux.require_eta);  //预计到港时间
        bl_event_map.put("destination_port_free_date",aux.destination_port_free_date);  //目的港免箱期
        bl_event_map.put("event_received_date",common.now()); //发起订舱委托时间
        bl_event_map.put("remark","货代:"+aux.carrier+";订舱备注:"+aux.booking_remark); //订舱备注
        bl_event_map.put("order_base_id",row.id); //对应基础订单
        bl_event_map.put("data_source","manual"); //数据来源
        bl_event_map.put("identify",$.userName); //身份验证
        insert_list.add(bl_event_map);
    }
    if (insert_list.length>0){
        $.queryService.batchInsert("tm_bl_event", insert_list);
    }

    // 23-03-17 gaoyang 增加发送订舱委托邮件功能
    // common.designateServprovCreateEmailFunc($,rows,aux);
    /*if (!_isNullOrEmpty(aux.serv_attribute4)) {
        common.designateServprovCreateEmailFunc($,rows,aux);
    }else {
        throw '选择的承运商未维护邮箱地址'
    }*/

    // 发送发货通知反馈接口
    //common.shipping_advice_transport_feedback_send($,rows,"","booking_commission","",common.now());

    //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.tm_ob_generate_booking_submit.success");

}

//基础订单--取消订舱委托
actions.cancel_booking = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg("=========rows=========" + rows);
    logmsg("=========aux=========" + aux);
    var ob_gid_list = common.arrayList();
    //调用订舱委托接口到承运商
    /*rows.forEach(function (row) {
        row.sync_identifier='D'
        var datas=common.arrayList()
        datas.add(row)
        aux.servprov_xid=row.serv__location_xid
        common.build_booking_commission_jsonObject($,datas,aux)
    })*/

    var user = $.userName;
    var user_num=$.queryService.select("choice").eq("category", "user_id").eq("value",user).findAll("label");
    if(user_num.size()>0){
        var user1  = user_num[0].label
    }
    else{
        var user1 = user
    }
    var operate_log_list=common.arrayList()
    // 0、校验
    for (var i = 0; i < rows.length; i++) {
        ob_gid_list.add(rows[i].id);
        //变更理由拼接
        if(aux.cancel_reason != null && aux.cancel_reason != ""){
            if(rows[i].cancel_reason != null && rows[i].cancel_reason != ""){
                rows[i].cancel_reason = rows[i].cancel_reason+'\n'+user1+":"+aux.cancel_reason
            }else {
                rows[i].cancel_reason = user1+":"+aux.cancel_reason
            }
            $.queryService.createUpdate("tm_order_base").in("id",ob_gid_list)
                .set("cancel_reason",rows[i].cancel_reason)
                .update();
            var booking_operate_log=common.hashMap(
                "type","取消订舱委托",
                "order_base_no",rows[i].order_base_no,
                "cancel_reason",aux.cancel_reason
            )
            operate_log_list.add(booking_operate_log)
        }
    }
    logmsg("===========操作列表为"+common.toJson(operate_log_list))
    if (operate_log_list.length){
        $.queryService.batchInsert("ob_booking_operate_log",operate_log_list)
    }
    // 1、更新货代等信息为空
    $.queryService.createUpdate("tm_order_base").in("id",ob_gid_list)
        .set("carrier",null)
        .set("carrier_id",null)
        .set("require_etd",null)
        .set("require_eta",null)
        .set("destination_port_free_date",null)
        .set("booking_remark",null)
        .set("booking_commission_date",null)
        .set("booking_status","unbooking")  //未订舱
        .set("current_node",null) //初始状态
        .set("shipowner",null) //船公司
        .set("shipowner_id",null) //船公司
        .set("bl_no",null) //提单号
        .set("booking_no",null) //订舱号
        .set("m_vsl_voy",null) //船名船次
        .set("f_vsl_voy",null) //驳船船名船次
        .set("etd",null) //预计开船时间
        .set("destination_port_free_date",null) //目的港免箱期
        .set("eta",null) //预计到港时间
        .set("epo",null) //预计开港日期
        .set("epc",null) //预计截港日期
        .set("remark",null) //备注
        .update();

    // 2、插入节点事件
    var insert_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var bl_event_map = common.hashMap();
        bl_event_map.put("bl_event_code","booking_cancel"); //取消订舱委托
        bl_event_map.put("fob",row.carrier);  //fob
        bl_event_map.put("fob_code",row.carrier_id);  //fob代码
        bl_event_map.put("order_base_id",row.id); //对应基础订单
        bl_event_map.put("data_source","manual"); //数据来源
        bl_event_map.put("identify",$.userName); //身份验证
        insert_list.add(bl_event_map);
    }
    if (insert_list.length>0){
        $.queryService.batchInsert("tm_bl_event", insert_list);
    }

    //待开发--发送邮件和同步接口
    // 1、构造原货代数据
    // 1.1、按货代分组
    var map_by_serv = common.hashMap();
    for (var i = 0; i < rows.length; i++) {
        if (!map_by_serv[rows[i].carrier]) {
            var list1 = common.arrayList();
            list1.add(rows[i])
            map_by_serv[rows[i].carrier] = list1;
        }else {
            map_by_serv[rows[i].carrier].add(rows[i])
        }
    }
    // 1.2、分别发送取消邮件
    for (var key in map_by_serv) {
        var map = common.hashMap();
        map_by_serv.get(key)[0].require_etd = _isNullOrEmpty(map_by_serv.get(key)[0].require_etd) ? map_by_serv.get(key)[0].require_etd : common.getDateStr(map_by_serv.get(key)[0].require_etd);
        map_by_serv.get(key)[0].require_eta = _isNullOrEmpty(map_by_serv.get(key)[0].require_eta) ? map_by_serv.get(key)[0].require_eta : common.getDateStr(map_by_serv.get(key)[0].require_eta);
        map.put("carrier_id",map_by_serv.get(key)[0].carrier_id);
        map.put("carrier",map_by_serv.get(key)[0].carrier);
        map.put("require_etd",map_by_serv.get(key)[0].require_etd);
        map.put("require_eta",map_by_serv.get(key)[0].require_eta);
        map.put("destination_port_free_date",map_by_serv.get(key)[0].destination_port_free_date);
        map.put("booking_remark",map_by_serv.get(key)[0].booking_remark);
        var cancel_reason = aux.cancel_reason;
        //common.designateServprovCancelEmailFunc($,map_by_serv.get(key),map,cancel_reason);
    }

    response.code = 'none';
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.cancel_booking.success");
}


//基础订单-修改船期--打开panel
actions.tmChangeShippingDateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows.length==1?rows[0]:common.hashMap(
        "m_vsl_voy",null,
        "f_vsl_voy",null,
        "bl_no",null,
        "booking_no",null,
        "early_pickup_date",null,
        "etd",null,
        "actual_sail_time",null,
        "eta",null,
        "epo",null,
        "epc",null,
        "destination_port_free_date2",null,
        "f_eta",null,
        "f_etd",null,
        "f_atd",null
    )
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'changeShippingDatePanel',
        'value': row
    })
    response.appendData(common.arrayList({
        'rawEventName': 'changeShippingDatePanel.showDialog',
        'rawEventData': 'data'
    }))
}
//订舱委托--修改船期确认
actions.tmChangeShippingDatePanelSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var changeShippingDatePanel = aux.changeShippingDatePanel;
    var rows = aux.rows;
    common.shedule_check_time_by_order($,changeShippingDatePanel)
    //校验勾选数据是否为一条
    if (scpListIsNullOrEmpty(rows)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.select_booking_order");
    }
    if(rows.length>1){
        if (!common.isNullOrEmpty(changeShippingDatePanel.bl_no)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.not_update_select_more_bl_no");
        }
        if (!common.isNullOrEmpty(changeShippingDatePanel.booking_no)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.not_update_select_more_booking_no");
        }
    }
    if (rows.length==1){
        if (common.isNullOrEmpty(changeShippingDatePanel.bl_no) && common.isNullOrEmpty(changeShippingDatePanel.booking_no)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.not_both_empty");
        }
    }

    //构造更新语句
    var update_map = common.hashMap();
    update_map.put("m_vsl_voy",changeShippingDatePanel.m_vsl_voy); //船名船次
    update_map.put("f_vsl_voy",changeShippingDatePanel.f_vsl_voy); //驳船船名船次
    update_map.put("bl_no",changeShippingDatePanel.bl_no); //提单号
    update_map.put("booking_no",changeShippingDatePanel.booking_no); //托书号/订舱号
    update_map.put("early_pickup_date",changeShippingDatePanel.early_pickup_date); //预计提货时间
    update_map.put("etd",changeShippingDatePanel.etd); //预计开船时间
    update_map.put("actual_sail_time",changeShippingDatePanel.actual_sail_time); //实际开船时间
    update_map.put("eta",changeShippingDatePanel.eta); //预计到港时间
    update_map.put("epo",changeShippingDatePanel.epo); //预计开港时间
    update_map.put("epc",changeShippingDatePanel.epc); //预计截港时间
    update_map.put("destination_port_free_date2",changeShippingDatePanel.destination_port_free_date2); //目的港免堆期
    update_map.put("f_etd",changeShippingDatePanel.f_etd); //驳船预计开船时间
    update_map.put("f_eta",changeShippingDatePanel.f_eta); //驳船预计到港时间
    update_map.put("f_atd",changeShippingDatePanel.f_atd); //驳船实际开船时间



    //23-03-15 gaoyang 增加校验-订舱提单号不能重复
    if (!_isNullOrEmpty(changeShippingDatePanel.booking_no)) {
        var check_booking_no_list=$.queryService.select("tm_order_base").eq("booking_no",changeShippingDatePanel.booking_no).ne("id",rows[0].id).findAll("id")
        if (check_booking_no_list.size() > 0) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.booking_no_exist", [changeShippingDatePanel.booking_no], "默认内容");
        }
    }
    if (!_isNullOrEmpty(changeShippingDatePanel.bl_no)) {
        var check_bl_no_list=$.queryService.select("tm_order_base").eq("bl_no",changeShippingDatePanel.bl_no).ne("id",rows[0].id).findAll("id")
        if (check_bl_no_list.size() > 0) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.bl_no_exist", [changeShippingDatePanel.bl_no], "默认内容");
        }
    }

    //更新基础订单
    logmsg("=======更新基础数据了========");
    var ob_id_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        ob_id_list.add(rows[i].id);
    }
    var update = $.queryService.createUpdate("tm_order_base").in("id",ob_id_list);
    var old_list=$.queryService.select("tm_order_base_query").in("id",ob_id_list).findAll()
    for (var key in update_map) {
        if (ob_id_list.size() > 1) {
            if (!_isNullOrEmpty(update_map[key])) {
                update.set(key,update_map[key]);
            }
        }else {
            update.set(key,update_map[key]);
        }
    }
    update.update();
    var new_list=$.queryService.select("tm_order_base_query").in("id",ob_id_list).findAll()
    var re_push_list=common.arrayList()
    var shipping_date_log_list=common.arrayList()
    old_list.forEach(function (ol) {
        var shipping_date_log_map=common.hashMap()
        shipping_date_log_map.put("m_vsl_voy",changeShippingDatePanel.m_vsl_voy)
        shipping_date_log_map.put("f_vsl_voy",changeShippingDatePanel.f_vsl_voy);
        shipping_date_log_map.put("bl_no",changeShippingDatePanel.bl_no);
        shipping_date_log_map.put("booking_no",changeShippingDatePanel.booking_no);
        shipping_date_log_map.put("early_pickup_date",changeShippingDatePanel.early_pickup_date);
        shipping_date_log_map.put("etd",changeShippingDatePanel.etd);
        shipping_date_log_map.put("atd",changeShippingDatePanel.actual_sail_time);
        shipping_date_log_map.put("eta",changeShippingDatePanel.eta);
        shipping_date_log_map.put("epo",changeShippingDatePanel.epo);
        shipping_date_log_map.put("epc",changeShippingDatePanel.epc);
        shipping_date_log_map.put("destination_port_free_date2",changeShippingDatePanel.destination_port_free_date2);
        shipping_date_log_map.put("f_etd",changeShippingDatePanel.f_etd);
        shipping_date_log_map.put("f_eta",changeShippingDatePanel.f_eta);
        shipping_date_log_map.put("f_atd",changeShippingDatePanel.f_atd);
        shipping_date_log_map.put("order_base_id",ol.id);
        shipping_date_log_map.put("data_source","manual");
        var email_change_message=''
        new_list.forEach(function (nl) {
            if (nl.whether_subscribed=='1' && ol.id==nl.id && (ol.bl_no != nl.bl_no || ol.shipowner!=nl.shipowner)){
                re_push_list.add(nl)
            }
            if((nl.push_cms=="1" || nl.push_cms=="4") && ol.booking_no != nl.booking_no && ol.id==nl.id){
                //如果已推送cms并且更新的订舱号,更新推送标识为0
                logmsg("=====更新了订舱号")
                $.queryService.createUpdate("tm_order_base").eq("id",nl.id).set("push_cms","0").set("feedback_status",null).update()
            }
            //判断哪些字段修改,更新对应的是否更新字段的值以及拼接邮件中的更新信息
            if (ol.order_base_no==nl.order_base_no){
                //同一单,开始判断
                var map=common.hashMap(
                    "m_vsl_voy","船名船次",
                    "f_vsl_voy","驳船船名船次",
                    "bl_no","提单号",
                    "booking_no","托数号/订舱号",
                    "early_pickup_date","预计提货时间",
                    "etd","预计开船时间",
                    "actual_sail_time","实际开船时间",
                    "eta","预计到港时间",
                    "epo","预计开港时间",
                    "epc","预计截港时间",
                    "f_etd","驳船预计开船时间",
                    "f_eta","驳船预计到港时间",
                    "f_atd","驳船实际开船时间"
                )
                email_change_message=common.schedule_compare_change($,ol,nl,map,shipping_date_log_map)
                $.queryService.createUpdate("tm_order_base").eq("id",nl.id).set("change_message",email_change_message).update()

                logmsg("===========更新记录为"+email_change_message)
                logmsg("===========更新map为"+common.toJson(update_map))
            }
        })
        shipping_date_log_map.put("change_message",email_change_message);
        shipping_date_log_list.add(shipping_date_log_map)
    })
    //调用发布订阅公共方法
    /*if (re_push_list.length){
        try {
            common.elaneOceanSubscribeCommon($, re_push_list)
        } catch (e) {
            logmsg("============批量更新修改重新发起订阅报错"+e)
        }
    }*/
    /*更新运输订单*/
    var order_release_list=$.queryService.select("tm_order_release").in("order_base_id",ob_id_list).findAll("order_base_id")
    if (order_release_list.length>0){
        //更新运输订单
        order_release_list.forEach(function (order) {
            var or_update_map = common.hashMap();
            or_update_map.put("m_vsl_voy",changeShippingDatePanel.m_vsl_voy);
            or_update_map.put("f_vsl_voy",changeShippingDatePanel.f_vsl_voy);
            or_update_map.put("bl_no",changeShippingDatePanel.bl_no);
            or_update_map.put("booking_no",changeShippingDatePanel.booking_no);
            or_update_map.put("early_pickup_date",changeShippingDatePanel.early_pickup_date);
            or_update_map.put("m_etd",changeShippingDatePanel.etd); //预计开船时间
            var update = $.queryService.createUpdate("tm_order_release").eq("order_base_id",order.order_base_id);
            for (var key in or_update_map) {
                if (rows.length==1){
                    update.set(key,or_update_map[key]);
                }else{
                    if (!common.isNullOrEmpty(or_update_map[key])){
                        update.set(key,or_update_map[key]);
                    }
                }
            }
            update.update();
        })
    }

    var shipment_list=$.queryService.select("tm_shipment").in("order_base_id",ob_id_list).findAll("id")
    if (shipment_list.length>0){
        //更新运单
        //var update_list=common.arrayList()
        shipment_list.forEach(function (ship) {
            var or_update_map = common.hashMap();
            or_update_map.put("m_vsl_voy",changeShippingDatePanel.m_vsl_voy);
            or_update_map.put("f_vsl_voy",changeShippingDatePanel.f_vsl_voy);
            or_update_map.put("bl_no",changeShippingDatePanel.bl_no);
            or_update_map.put("booking_no",changeShippingDatePanel.booking_no);
            or_update_map.put("local_etd",changeShippingDatePanel.early_pickup_date);
            or_update_map.put("m_etd",changeShippingDatePanel.etd); //预计开船时间
            or_update_map.put("m_eta",changeShippingDatePanel.eta); //预计到港时间
            var update = $.queryService.createUpdate("tm_shipment").eq("id",ship.id)
            for (var key in or_update_map) {
                if (rows.length==1){
                    update.set(key,or_update_map[key]);
                }else{
                    if (!common.isNullOrEmpty(or_update_map[key])){
                        update.set(key,or_update_map[key]);
                    }
                }
            }
            update.update();
        })
    }

    //插入修改记录表
    logmsg("====修改记录表长度"+shipping_date_log_list.length)
    if(shipping_date_log_list.length){
        $.queryService.batchInsert("tm_shipping_date_log",shipping_date_log_list);
    }


    // 触发更新eta超过三天预警
    //common.overseaEtaChangeEmailSend($,null,ob_id_list,null);

    //重新触发报关同步接口（页面上已触发）

    //返回信息
    response.code = "none";
    response.message = "修改成功";
}
/*前面的时间不能晚于后面的时间*/
common.shedule_check_time_by_order=function ($,data) {
    var attribute_map=common.hashMap(
        "early_pickup_date",$.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.early_pickup_date"),
        "epo",$.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.epo"),
        "epc",$.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.epc"),
        "etd",$.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.etd"),
        "eta",$.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.eta")
    )
    var list=common.arrayList()
    list.add("early_pickup_date")
    list.add("epo")
    list.add("epc")
    list.add("etd")
    list.add("eta")
    for (var i = 0; i < list.length-1; i++) {
        if(!_isNullOrEmpty(data[list[i]]) && !_isNullOrEmpty(data[list[i+1]])){
            if(data[list[i]].toString().substring(0,10) > data[list[i+1]].toString().substring(0,10)){
                var para2=attribute_map[list[i+1]];
                var args=[attribute_map[list[i]],para2];
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.not_later_than", args, "默认内容");
            }
        }
    }

}
//判断list是否为空
function scpListIsNullOrEmpty(list) {
    if (list == null || list.size() <= 0) {
        return true;
    }else {
        return false;
    }
}
//比较新老数据是否变化
//除了船名船次、目的港免堆期、预计开港、预计截港其他字段修改都会生成修改记录
common.schedule_compare_change=function ($,ol,nl,map,shipping_date_log_map) {
    var email_change_message=""
    map.forEach(function (key,value) {
        logmsg("========原"+value+"为"+ol[key])
        logmsg("========现"+value+"为"+nl[key])
        if (common.isNullOrEmpty(ol[key])&&common.isNullOrEmpty(nl[key])){

        }else{
            if ((common.isNullOrEmpty(ol[key])&&!common.isNullOrEmpty(nl[key]))|| (!common.isNullOrEmpty(ol[key])&&common.isNullOrEmpty(nl[key])) ||  ol[key].toString()!=nl[key].toString()){
                if (key=="actual_sail_time"){
                    shipping_date_log_map.put("is_atd_update","1")
                }else{
                    var key1="is_"+key+"_update"
                    shipping_date_log_map.put(key1,"1")
                }
                //给更新标识复制
                if (key!="m_vsl_voy" && key!="epo" && key!="epc"){
                    //这些字段不在cms报关接口中,所以邮件不拼接
                    if (key=="early_pickup_date" || key=='etd' || key=='actual_sail_time' || key=='eta' || key=='f_etd' || key=='f_eta' || key=='f_atd' ){
                        email_change_message+=value+"由"+(common.isNullOrEmpty(ol[key])?"空":common.formatDateTime(ol[key], "yyyy-MM-dd"))+"更新为"+(common.isNullOrEmpty(nl[key])?"空":common.formatDateTime(nl[key], "yyyy-MM-dd"))+";"
                    }else{
                        email_change_message+=value+"由"+(common.isNullOrEmpty(ol[key])?"空":ol[key])+"更新为"+nl[key]+";"
                    }
                }
            }
        }

    })
    return email_change_message
}


//基础订单-查看船期修改记录-打开panel
actions.tmShippingDateLogOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    //构造panel的空数组数据
    var list=$.queryService.select("tm_shipping_date_log").eq("order_base_id",row.id).orderBy("insert_date", "DESC").findAll();
    logmsg("===查到的明细为"+common.toJson(list))
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'tmShippingDateLogOpenPanel',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'tmShippingDateLogOpenPanel.showDialog',
        'rawEventData': 'data'
    }))
}
//基础订单-批量更新--打开panel
actions.tmObBatchUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var map = common.hashMap();
    if (rows.length > 1) {
        map.put("order_type",rows[0].order_type);
        map.put("order_type_label",rows[0].order_type_label);
        map.put("opi_number",null);
        map.put("clearing_company",null);
        map.put("cost_center",null);
        map.put("inco_term",null);
        map.put("sales_area",null);
        map.put("transport_mode",null);
        map.put("shipowner",null);
        map.put("eflow",null);
        map.put("source_location_name",null);
        map.put("dest_location_name",null);
        map.put("source_location_id",null);
        map.put("dest_location_id",null);
        map.put("port_of_source_location_name",null);
        map.put("port_of_source_location_id",null);
        map.put("port_of_dest_location_id",null);
        map.put("port_of_dest_location_name",null);
        map.put("equipment_group",null);
        map.put("booking_no",null);
        map.put("bl_no",null);
        map.put("quotation_form",null);
        map.put("multimodal_transport",null);
        map.put("f_vsl_voy",null);
        map.put("m_vsl_voy",null);
        map.put("m_pol",null);
        map.put("is_miscellaneous_transport",null);
        map.put("early_pickup_date",null);
    }else {
        map = rows[0];
    }

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'obBatchUpdatePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'obBatchUpdatePanel.showDialog',
        'rawEventData': 'data'
    }))
}
//基础订单--批量更新-确认
actions.tmObBatchUpdatePanelSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var obBatchUpdatePanel = aux.obBatchUpdatePanel;
    var rows = aux.rows;
    if (rows[0].order_type.indexOf("国内")>=0){
        //国内基础订单必填项校验
        common.ob_check_inland_param($,obBatchUpdatePanel)
    }else{
        //国际基础订单必填项校验
        common.ob_check_oversea_param($,obBatchUpdatePanel)
    }
    var update_map = common.hashMap();
    var ob_xid_str = '';
    var ob_id_list = common.arrayList();
    //校验勾选数据是否为一条
    if (scpListIsNullOrEmpty(rows)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.select_ob")
    }else if (rows.size() == 1) {
        update_map.put("opi_number",obBatchUpdatePanel.opi_number); //OPI NO.
        update_map.put("booking_no",obBatchUpdatePanel.booking_no); //订舱号
        update_map.put("bl_no",obBatchUpdatePanel.bl_no); //提单号
        //增加校验-订舱提单号不能重复
        if (!_isNullOrEmpty(obBatchUpdatePanel.booking_no)) {
            var check_booking_no_list=$.queryService.select("tm_order_base").eq("booking_no",obBatchUpdatePanel.booking_no).ne("id",rows[0].id).findAll("id")
            if (check_booking_no_list.size() > 0) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.booking_no_exist", [obBatchUpdatePanel.booking_no], "默认内容");
            }
        }
        if (!_isNullOrEmpty(obBatchUpdatePanel.bl_no)) {
            var check_bl_no_list=$.queryService.select("tm_order_base").eq("bl_no",obBatchUpdatePanel.bl_no).ne("id",rows[0].id).findAll("id")
            if (check_bl_no_list.size() > 0) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.bl_no_exist", [obBatchUpdatePanel.bl_no], "默认内容");
            }
        }
    }
    for (var i = 0; i < rows.length; i++) {
        ob_id_list.add(rows[i].id);
        if (rows[i].inco_term!="DDP" && rows[i].inco_term!="DAP" && (rows[i].order_type=='海外料件' || rows[i].order_type=='海外组件') && !common.isNullOrEmpty(obBatchUpdatePanel.port_of_dest_location_id)){
            //表示可以更新基础订单明细的目的地
            $.queryService.createUpdate("tm_order_base_line").eq("order_base_id",rows[i].id).set("dest_location_gid",obBatchUpdatePanel.port_of_dest_location_id).ne("scp_deleted","Y").update()
        }
        //20230519 lwl 更新贸易条款更新到明细上的贸易条款
        if(!common.isNullOrEmpty(obBatchUpdatePanel.inco_term_id)){
            $.queryService.createUpdate("tm_order_base_line").eq("order_base_id",rows[i].id).set("inco_term",obBatchUpdatePanel.inco_term).ne("scp_deleted","Y").update()
        }
    }
    if(obBatchUpdatePanel.multimodal_transport=='barge' && common.isNullOrEmpty(obBatchUpdatePanel.transit_port_name)){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.transit_port_not_empty");
    }
    // FOB校验起运港不能有值
    if (obBatchUpdatePanel.inco_term == 'FOB' && !_isNullOrEmpty(obBatchUpdatePanel.port_of_source_location_name)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.fob_no_port_of_source");
    }
    if (obBatchUpdatePanel.inco_term == 'FCA' && !_isNullOrEmpty(obBatchUpdatePanel.port_of_source_location_name)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.fca_no_port_of_source");
    }
    if (obBatchUpdatePanel.inco_term== 'FCA' && !_isNullOrEmpty(obBatchUpdatePanel.port_of_dest_location_name)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.fca_no_port_of_dest");
    }
    if (obBatchUpdatePanel.inco_term== 'FAS' && !_isNullOrEmpty(obBatchUpdatePanel.port_of_source_location_name)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.fas_no_port_of_source");
    }
    

    //构造更新语句
    update_map.put("cost_center",obBatchUpdatePanel.cost_center); //成本中心
    update_map.put("inco_term",obBatchUpdatePanel.inco_term); //贸易条款
    update_map.put("sales_area",obBatchUpdatePanel.sales_area); //销售区域
    update_map.put("transport_mode",obBatchUpdatePanel.transport_mode); //运输方式
    update_map.put("shipowner",obBatchUpdatePanel.shipowner); //船公司
    update_map.put("shipowner_id",obBatchUpdatePanel.shipowner_id); //船公司
    update_map.put("eflow",obBatchUpdatePanel.eflow); //eflow
    update_map.put("source_location_name",obBatchUpdatePanel.source_location_name); //始发地
    update_map.put("source_location_id",obBatchUpdatePanel.source_location_id); //始发地id
    update_map.put("dest_location_name",obBatchUpdatePanel.dest_location_name); //目的地
    update_map.put("dest_location_id",obBatchUpdatePanel.dest_location_id); //目的地id
    update_map.put("port_of_source_location_name",obBatchUpdatePanel.port_of_source_location_name); //起运港
    update_map.put("port_of_source_location_id",obBatchUpdatePanel.port_of_source_location_id); //起运港id
    update_map.put("port_of_dest_location_id",obBatchUpdatePanel.port_of_dest_location_id); //到货港
    update_map.put("port_of_dest_location_name",obBatchUpdatePanel.port_of_dest_location_name); //到货港
    update_map.put("equipment_group",obBatchUpdatePanel.equipment_group); //车厢车型
    update_map.put("quotation_form",obBatchUpdatePanel.quotation_form); //报价方式
    update_map.put("multimodal_transport",obBatchUpdatePanel.multimodal_transport); //MODE(多式联运)
    update_map.put("f_vsl_voy",obBatchUpdatePanel.f_vsl_voy); //F VSL/VOY
    update_map.put("m_vsl_voy",obBatchUpdatePanel.m_vsl_voy); //M VSL/VOY
    update_map.put("m_pol",obBatchUpdatePanel.m_pol); //M POL
    update_map.put("is_miscellaneous_transport",obBatchUpdatePanel.is_miscellaneous_transport); //是否杂项
    update_map.put("early_pickup_date",obBatchUpdatePanel.early_pickup_date); //预计提货时间
    update_map.put("transit_port_name",obBatchUpdatePanel.transit_port_name); //中转港
    update_map.put("transit_port_id",obBatchUpdatePanel.transit_port_id); //中转港

    var update = $.queryService.createUpdate("tm_order_base").in("id",ob_id_list);
    var old_list=$.queryService.select("tm_order_base").in("id",ob_id_list).findAll()
    for (var key in update_map) {
        if (ob_id_list.size() > 1) {
            if (!_isNullOrEmpty(update_map[key])) {
                update.set(key,update_map[key]);
                if(key=="shipowner" || key=="shipowner_id"){
                    //更新对应订单和运单的船公司
                    common.tm_update_or_sp_inspection_number($,ob_id_list,key,update_map[key])
                }
            }
        }else {
            update.set(key,update_map[key]);
            if(key=="shipowner" || key=="shipowner_id"){
                //更新对应订单和运单的船公司
                common.tm_update_or_sp_inspection_number($,ob_id_list,key,update_map[key])
            }
        }
    }
    update.update();
    if (ob_id_list.size() ==1 || (ob_id_list.size() > 1 && !common.isNullOrEmpty(obBatchUpdatePanel.transit_port))){
        $.queryService.createUpdate("tm_shipment").in("order_base_id",ob_id_list).set("transit_port_name",obBatchUpdatePanel.transit_port_name).set("transit_port_id",obBatchUpdatePanel.transit_port_id).update()
    }
    var new_list=$.queryService.select("tm_order_base_query").in("id",ob_id_list).findAll()
    var re_push_list=common.arrayList()
    old_list.forEach(function (ol) {
        new_list.forEach(function (nl) {
            if (nl.whether_subscribed=='1' && ol.order_base_no==nl.order_base_no && (ol.bl_no != nl.bl_no || ol.shipowner!=nl.shipowner)){
                re_push_list.add(nl)
            }
            if((nl.push_cms=="1" || nl.push_cms=="4") && ol.booking_no != nl.booking_no){
                //如果已推送cms并且更新的提单号,更新推送标识为0
                $.queryService.createUpdate("tm_order_base").eq("id",nl.id).set("push_cms","0").set("feedback_status",null).update()
            }
        })
    })
    //调用发布订阅公共方法
   /* if (re_push_list.length){
        try {
            common.elaneOceanSubscribeCommon($, re_push_list)
        } catch (e) {
            logmsg("============批量更新修改重新发起订阅报错"+e)
        }
    }*/

    //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.success");
}
common.ob_check_inland_param=function($,aux){
    var attribute_map=common.hashMap(
        "early_pickup_date",$.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.early_pickup_date"),
        "transport_mode",$.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.transport_mode"),
        "sales_area",$.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.sales_area"),
        "booking_no",$.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.booking_no")
    )
    attribute_map.forEach(function (key,value) {
        if (common.isNullOrEmpty(aux[key])){
            throw value+$.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.not_empty")
        }
    })
}
common.ob_check_oversea_param=function($,aux){
    var attribute_map=common.hashMap(
        "quotation_form",$.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.quotation_form"),
        "equipment_group",$.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.equipment_group"))
    attribute_map.forEach(function (key,value) {
        if (common.isNullOrEmpty(aux[key])){
            throw value+$.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.not_empty")
        }
    })
}
// 判断一个对象是否为 null（如果是字符串的话，还判断其是否为空白字符串）
var _isNullOrEmpty = function(obj) {
    if (typeof(obj) == "undefined") {
        return true
    }
    else if (obj == null) {
        return true
    }
    else {
        if (obj instanceof String && obj.trim().length() == 0) {
            return true
        }
        else {
            return false
        }
    }
}
//更新对应订单和运单的船公司
common.tm_update_or_sp_inspection_number=function ($,ob_id_list,key,value) {
    logmsg("===========更新对应订单和运单船公司开始")
    if (!common.isNullOrEmpty(value)){
        $.queryService.createUpdate("tm_order_release").in("order_base_id",ob_id_list).set(key,value).update();
        $.queryService.createUpdate("tm_shipment").in("order_base_id",ob_id_list).set(key,value).update();
    }
    logmsg("===========更新对应订单和运单船公司结束")
}

//基础订单-提单文件上传
actions.tm_upload_loading_bill = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    var row=rows[0]
    row.put("image_group",aux.image_group)
    row.put("on_board_time",aux.on_board_time)
    row.put("file_upload_time",common.now())
    row.put("file_upload_user",$.userName)
    row.put("loading_upload_status","1")
    $.queryService.update("tm_order_base",row,"image_group","on_board_time","file_upload_time","file_upload_user","loading_upload_status");
    //提单上传完成之后调用cms提单回传接口

    var list=common.arrayList()
    if ((!(common.isNullOrEmpty(row.bl_no)||common.isNullOrEmpty(row.booking_no))) && row.order_type.indexOf("海外")>=0){
        list.add(row)
        var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
        try {
            //调用提单信息回传接口
            //adapterProtocolService.outputs(null, "blInformationReturn", list);
        } catch (e) {
        }
    }
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_upload_loading_bill.success");
}
//基础订单-运单查询--打开panel
actions.tmObShipmentOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]

    //构造数据
    var list = $.queryService.select("tm_shipment_query").eq("order_base_id",row.id).findAll();
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'orderBaseOpenPanel',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'orderBaseOpenPanel.showDialog',
        'rawEventData': 'data'
    }))
}
//基础订单--进度更新
actions.tm_bl_event_update = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    //基础订单、节点数据更新
    var message=common.tm_ob_update_progress($,rows,aux,"manual")
    //返回信息
    response.code = "none";
    if(common.isNullOrEmpty(message)){
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_update.success");
    }else{
        response.message = message
    }
}
//基础订单-节点更新公关方法
common.tm_ob_update_progress=function($,rows,aux,data_source){
    // 构造更新数据
    var update_map = common.hashMap();
    if (scpStrIsNullOrEmpty(aux.bl_event_code)) {
        //throw '请选择事件类型';
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ob_update_progress.select_event_type");
    }else if (aux.bl_event_code == 'booking_confirmed') { //订舱确认
        // 校验是否填写字段
        tm_bl_event_check_for_layout($,aux,aux.bl_event_code,rows)
        update_map.put("m_vsl_voy",aux.m_vsl_voy); //船名船次
        update_map.put("f_vsl_voy",aux.f_vsl_voy); //驳船船名船次
        update_map.put("booking_no",aux.booking_no); //托书号/订舱号
        update_map.put("bl_no",aux.bl_no); //提单号
        update_map.put("etd",aux.etd); //预计开船时间
        update_map.put("eta",aux.eta); //预计到港时间
        update_map.put("epo",aux.epo); //预计开港时间
        update_map.put("epc",aux.epc); //预计截港时间
        update_map.put("f_etd",aux.f_etd); //驳船预计开船时间
        update_map.put("f_eta",aux.f_eta); //驳船预计到港时间
        update_map.put("booking_status","booking_completed"); //基础订单-订舱状态-订舱完成
        update_map.put("current_node",aux.bl_event_code); //基础订单-当前节点-订舱确认
        update_map.put("shipowner",aux.shipowner); //船公司
        update_map.put("shipowner_id",aux.shipowner_id); //船公司
        if (!common.isNullOrEmpty(aux.destination_port_free_date)){
            update_map.put("destination_port_free_date",aux.destination_port_free_date); //目的港免箱期
        }
        if (!common.isNullOrEmpty(aux.destination_port_free_date2)){
            update_map.put("destination_port_free_date2",aux.destination_port_free_date2); //目的港免堆期
        }
        if(!common.isNullOrEmpty(aux.estimated_pack_time)){
            //为空时不更新
            update_map.put("early_pickup_date",aux.estimated_pack_time); //预计装箱时间
        }
        update_map.put("booking_confirmation_remark",aux.remark); //备注

        if(rows.length>1 && aux.bl_event_code == 'booking_confirmed' ){
            //throw '订舱确认节点只能选择一条数据!'
            throw $.getProject().getMessageSourceAccessor().getMessage("booking_confirmed_not_more_data");
        }
        //23-03-15 gaoyang 增加校验-订舱提单号不能重复
        if (!_isNullOrEmpty(aux.booking_no)) {
            var check_booking_no_list=$.queryService.select("tm_order_base").eq("booking_no",aux.booking_no).ne("id",rows[0].id).findAll("id")
            if (check_booking_no_list.size() > 0) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.booking_no_exist", [aux.booking_no], "默认内容");
            }
        }
        if (!_isNullOrEmpty(aux.bl_no)) {
            var check_bl_no_list=$.queryService.select("tm_order_base").eq("bl_no",aux.bl_no).ne("id",rows[0].id).findAll("id")
            if (check_bl_no_list.size() > 0) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.bl_no_exist", [aux.bl_no], "默认内容");
            }
        }

    }else if (aux.bl_event_code == 'customs_clearance') {
        tm_bl_event_check_for_layout($,aux,aux.bl_event_code,rows)
        update_map.put("current_node",aux.bl_event_code);  //节点更新
        update_map.put("actual_clearance_time",aux.actual_clearance_time);  //清关时间
    }

    // 记录基础订单号
    var ob_id_list = common.arrayList();
;
    //节点明细map
    var bl_update_map=common.hashMap();
    rows.forEach(function (row) {
        ob_id_list.add(row.id)
    })
    if (aux.bl_event_code == 'booking_confirmed'){
        //订舱确认时,添加判断已推送并且更新提单号
        var ob_data=$.queryService.select("tm_order_base").eq("id",rows[0].id).findAll("push_cms","bl_no","booking_no")[0]
        var confirm_list=$.queryService.select("tm_bl_event").eq("order_base_id",rows[0].id).eq("bl_event_code","booking_confirmed").orderBy("insert_date",false).findAll()
        if(((ob_data.push_cms=="1"||ob_data.push_cms=="4") && aux.booking_no!=ob_data.booking_no) || (confirm_list.length>0 && confirm_list[0].booking_no!=aux.booking_no)){
            $.queryService.createUpdate("tm_order_base").eq("id",rows[0].id).set("push_cms","0").set("feedback_status",null).update()
        }

    }
    var update = $.queryService.createUpdate("tm_order_base").in("id",ob_id_list)
    for (var key in update_map) {
        update.set(key,update_map.get(key))
    }
    update.update();
    // 循环基础订单list进行处理
    for (var i = 0; i < rows.length; i++) {
        // 1、分别插入事件表
        if(aux.bl_event_code == 'booking_confirmed'){
            bl_update_map.put("fob",rows[i].carrier);
            bl_update_map.put("fob_code",rows[i].carrier_id);
            bl_update_map.put("port_of_source_location_id",rows[i].port_of_source_location_id);
            bl_update_map.put("port_of_source_location_name",rows[i].port_of_source_location_name);
            bl_update_map.put("port_of_dest_location_name",rows[i].port_of_dest_location_name);
            bl_update_map.put("port_of_dest_location_id",rows[i].port_of_dest_location_id);
            bl_update_map.put("inspection_number",rows[i].shipowner);
            bl_update_map.put("m_vsl_voy",aux.m_vsl_voy);
            bl_update_map.put("f_vsl_voy",aux.f_vsl_voy);
            bl_update_map.put("bl_no",aux.bl_no);
            bl_update_map.put("booking_no",aux.booking_no);
            bl_update_map.put("destination_port_free_date",aux.destination_port_free_date);
            bl_update_map.put("estimated_pack_time",aux.estimated_pack_time);
            bl_update_map.put("etd",aux.etd);
            bl_update_map.put("eta",aux.eta);
            bl_update_map.put("epo",aux.epo);
            bl_update_map.put("epc",aux.epc);
            bl_update_map.put("business_type",rows[i].business_type);
        }else if(aux.bl_event_code == 'customs_clearance'){
            bl_update_map.put("actual_clearance_time",aux.actual_clearance_time);
            bl_update_map.put("business_type",rows[i].business_type);
        }
        bl_update_map.put("order_base_id",rows[i].id);
        bl_update_map.put("data_source",data_source);
        bl_update_map.put("identify",$.userName);
        bl_update_map.put("bl_event_code",aux.bl_event_code);
        bl_update_map.put("event_date",common.now());
        $.queryService.insert("tm_bl_event",bl_update_map);
        /*// 发送发货通知反馈接口
        if (aux.bl_event_code == "customs_clearance") {
            // 清关完成取清关完成时间
            common.shipping_advice_transport_feedback_send($,rows,"",aux.bl_event_code,"",aux.actual_clearance_time);
        }else {
            common.shipping_advice_transport_feedback_send($,rows,"",aux.bl_event_code,"",common.now());
        }*/

    }
    return ""

}
/*基础订单-运单-节点更新-页面参数校验*/
function tm_bl_event_check_for_layout($,aux,code,rows) {
    if (code == 'booking_confirmed') {  //订舱确认
        if (scpStrIsNullOrEmpty(aux.event_date)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.event_data_not_empty");
        }else if(scpStrIsNullOrEmpty(aux.shipowner)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.shipowner_not_empty");
        }else if(scpStrIsNullOrEmpty(aux.m_vsl_voy)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.m_vsl_voy_not_empty");

        }else if(scpStrIsNullOrEmpty(aux.bl_no)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.bl_no_not_empty");

        }else if(scpStrIsNullOrEmpty(aux.booking_no)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.booking_no_not_empty");

        }else if(scpStrIsNullOrEmpty(aux.etd)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.etd_not_empty");

        }else if(common.isNullOrEmpty(aux.destination_port_free_date)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.destination_port_free_date_not_empty");

        }else if(isNaN(aux.destination_port_free_date)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.destination_port_free_date_be_number");

        }else if(!common.isNullOrEmpty(aux.destination_port_free_date2) && isNaN(aux.destination_port_free_date2)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.destination_port_free_date2_be_number");

        }else if(aux.destination_port_free_date<=0){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.destination_port_free_date_gt_zero");

        }else if(scpStrIsNullOrEmpty(aux.estimated_pack_time)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.estimated_pack_time_not_empty");
        }else if(scpStrIsNullOrEmpty(aux.eta)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.eta_not_empty");
        }
        var list=null
        rows.forEach(function (row) {
            list=$.queryService.select("tm_bl_event").eq("order_base_id",row.id).orderBy("insert_date", "DESC").findAll("bl_event_code")
            if (list.length){
                for (var j = 0; j < list.length; j++) {
                    if(list[j].bl_event_code=='booking_cancel'){
                        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_booking_commission",[row.order_base_no],'默认内容');
                    }else if(list[j].bl_event_code=='booking_commission'){
                        break;
                    }
                }
            }else{
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_booking_commission",[row.order_base_no],'默认内容');
            }
            if (row.carrier!=rows[0].carrier){
                //throw '承运商不同的订单不能一起订舱确认!'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.different_carrier_not_confirm");
            }
            if (row.status != 'new' && row.status != 'release_cancel'){
                //throw '订单号为'+row.order_base_gid+'的状态必须为新建或者全部取消发放才能订舱确认'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.new_or_cancel_confirm",[row.order_base_no],'默认内容');
            }
            if (row.current_node!='booking_commission'){
                //throw '订单号为'+row.order_base_gid+'的节点不为订舱委托,不能订舱确认'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.not_booking_commission_can_not_confirm",[row.order_base_no],'默认内容');
            }
        })

    }else if (code == 'customs_clearance') { //清关完成
        if (scpStrIsNullOrEmpty(aux.actual_clearance_time)) {
            //throw '清关完成时间不能为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.actual_clearance_time_not_empty");
        }
        rows.forEach(function (row) {
            if (row.current_node!='vessel_arrival'){
                //throw '订单号为'+row.order_base_gid+'的节点不为到达目的港,不能更新为清关完成节点'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.not_arriver_dest_port",[row.order_base_no],'默认内容');
            }
        })
    }else if(code=='truck_vehicle_dispatching'){ //派车
        if (common.isNullOrEmpty(aux.car_number)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.truck_no_not_empty");
        }
        if (common.isNullOrEmpty(aux.local_etd)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.early_pick_up_date_not_empty");
        }
        rows.forEach(function (row) {
            if (!common.isNullOrEmpty(row.current_node)){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.current_node_not_empty",[row.shipment_no],'默认内容');

            }
        })
    }else if(code=='empty_equipment_dispatched'){ //已提空箱
        //已提空箱校验
        if (common.isNullOrEmpty(aux.container_no)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.container_no_not_empty");
        }
        if (rows.length>1&&(!scpStrIsNullOrEmpty(aux.container_no)||!scpStrIsNullOrEmpty(aux.lead_seal_number))){
            //throw '箱号、封号不能批量录入!'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.container_no_seal_not_together");
        }
        rows.forEach(function (row) {
            if(row.order_type.indexOf("国内")>=0){
                //国内没有已提空箱节点
                //throw '运单号为'+row.shipment_xid+'的为国内运单,不能更新为已提空箱节点'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.inland_ship_not_update__equipment_dispatched",[row.shipment_no],'默认内容');
            }else{
                if (row.current_node!='truck_vehicle_dispatching'){
                    //throw '运单号为'+row.shipment_xid+'的节点不为派车,不能更新为已提空箱节点'
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.not_truck_not_empty_equipment",[row.shipment_no],'默认内容');

                }
            }
        })
    }else if(code=='truck_arrive'){ //已到厂
        if (common.isNullOrEmpty(aux.actual_arrival_time)){
            //throw '实际到厂时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.actual_arrival_time_not_empty");
        }
        rows.forEach(function (row) {
            if(row.order_type.indexOf("国内")>=0){
                //国内没有已提空箱节点
                if (row.current_node!='truck_vehicle_dispatching'){
                    //throw '运单号为'+row.shipment_xid+'的节点不为派车,不能更新为已到厂节点'
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.not_truck_not_truck_arrive",[row.shipment_no],'默认内容');
                }
            }else{
                if (row.current_node!='empty_equipment_dispatched' && row.shipment_type!="1"){
                    //throw '运单号为'+row.shipment_xid+'的节点不为已提空箱,不能更新为已到厂节点'
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.not_empty_equipment_not_truck_arrive",[row.shipment_no],'默认内容');
                }
            }
        })
    }else if(code=='truck_departure'){ //仓库已发货
        if (common.isNullOrEmpty(aux.actual_delivery_time)){
            //throw '实际发货时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.actual_delivery_time_not_empty");
        }
        rows.forEach(function (row) {
            if (row.current_node!='truck_arrive'){
                //throw '运单号为'+row.shipment_xid+'的节点不为已到厂,不能更新为仓库已发货节点'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_truck_arrive_not_truck_departure",[row.shipment_no],'默认内容');
            }
        })
    }else if(code=='truck_entry'){ //进港(到目的地)
        if (common.isNullOrEmpty(aux.actual_dest_port_time)){
            //throw '实际进港时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.actual_dest_port_time_not_empty");
        }
        rows.forEach(function (row) {
            if (row.shipment_type=='3'){
                if(!common.isNullOrEmpty(row.current_node)){
                    //throw '运单号为'+row.shipment_xid+'的节点不为空,不能更新为进港(到目的地)节点'
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.node_not_empty_not_truck_entry",[row.shipment_no],'默认内容');
                }
            }else {
                if (row.current_node!='truck_departure'){
                    //throw '运单号为'+row.shipment_xid+'的节点不为仓库已发货,不能更新为进港(到目的地)节点'
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_truck_departure_not_truck_entry",[row.shipment_no],'默认内容');

                }
            }
        })
    }else if(code=='loaded_on_vessel'){ //装船完成
        if (common.isNullOrEmpty(aux.actual_shipment_time)){
            //throw '实际装船完成时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.actual_shipment_time_not_empty");
        }
        rows.forEach(function (row) {
            if (row.current_node!='truck_entry'){
                //throw '运单号为'+row.shipment_xid+'的节点不为进港(到目的地),不能更新为装船完成节点'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_truck_entry_not_loaded_on_vessel",[row.shipment_no],'默认内容');
            }
        })
    }else if(code=='vessel_departure'){ //开船
        if (common.isNullOrEmpty(aux.actual_sail_time)){
            //throw '实际开船时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.actual_sail_time_not_empty");
        }
        rows.forEach(function (row) {
            if (row.current_node!='loaded_on_vessel'){
                //throw '运单号为'+row.shipment_xid+'的节点不为装船完成,不能更新为开船节点'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_loaded_on_vessel_to_vessel_departure",[row.shipment_no],'默认内容');
            }
        })
    }else if(code=='vessel_arrival'){ //到达目的港
        if (common.isNullOrEmpty(aux.actual_arrive_port_time)){
            //throw '实际到港时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.actual_arrive_port_time_not_empty");
        }
        rows.forEach(function (row) {
            if (row.current_node!='vessel_departure'){
                //throw '运单号为'+row.shipment_xid+'的节点不为开船,不能更新为到达目的港节点'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_vessel_departure_to_vessel_arrival",[row.shipment_no],'默认内容');
            }
        })
    }else if(code=='out_gate'){ //已提重箱
        if (common.isNullOrEmpty(aux.destination_pickup_time)){
            //throw '提重箱时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.destination_pickup_time_not_empty");
        }
        rows.forEach(function (row) {
            if (row.current_node!='customs_clearance'){
                //throw '运单号为'+row.shipment_xid+'的节点不为清关完成,不能更新为已提重箱节点'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_customs_clearance_to_out_gate",[row.shipment_no],'默认内容');

            }
        })
    }else if(code=='customs_clearance'){ //清关完成
        if (common.isNullOrEmpty(aux.actual_clearance_time)){
            //throw '清关完成时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.actual_clearance_time_empty");

        }
        rows.forEach(function (row) {
            if (row.current_node!='vessel_arrival'){
                //throw '运单号为'+row.shipment_xid+'的节点不为到达目的港,不能更新为清关完成节点'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_vessel_arrival_to_customs_clearance",[row.shipment_no],'默认内容');
            }
        })
    }else if(code=='customer_signature'){ //仓库/客户签收
        if (common.isNullOrEmpty(aux.customer_sign_time)){
            //throw '签收时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.customer_sign_time_empty");
        }
        rows.forEach(function (row) {
            if (row.current_node!='truck_departure'){
                //throw '运单号为'+row.shipment_xid+'的节点不为进港(到目的地),不能更新为仓库/客户签收节点'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_truck_departure_to_customer_signature",[row.shipment_no],'默认内容');
            }
        })
    }else if(code=='empty_committed'){ //已还箱
        if (common.isNullOrEmpty(aux.back_empty_box_time)){
            //throw '实际还箱时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.back_empty_box_time_not_empty");

        }
        rows.forEach(function (row) {
            if (row.current_node!='out_gate'){
                //throw '运单号为'+row.shipment_xid+'的节点不为已提重箱,不能更新为已还箱节点'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_out_gate_to_empty_committed",[row.shipment_no],'默认内容');

            }
        })
    }
}
//基础订单-修改订舱货代
actions.tm_update_fob = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    rows.forEach(function (row) {
        row.put("carrier_id",aux.carrier_id)
        row.put("carrier",aux.carrier)
    })
    var ob_id_list = common.arrayList();

    var user = $.userName;
    var user_list= $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll("label")
    if (user_list.length>0){
        user=user_list[0].label
    }
    var operate_log_list=common.arrayList()
    // 0、校验
    for (var i = 0; i < rows.length; i++) {
        if (scpStrIsNullOrEmpty(rows[i].transport_mode)) {
            //throw '运输方式不能为空';
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_update_fob.transport_mode_not_empty");
        }
        if (rows[i].order_type != rows[0].order_type) {
            //throw '勾选的数据中订单类型不一致';
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_update_fob.response.tm_update_fob.different_order_type");
        }
        ob_id_list.add(rows[i].id);
        //变更理由拼接
        if(aux.cancel_reason != null && aux.cancel_reason != ""){
            if(rows[i].cancel_reason != null && rows[i].cancel_reason != ""){
                rows[i].cancel_reason = rows[i].cancel_reason+'\n'+user+":"+aux.cancel_reason
            }else {
                rows[i].cancel_reason = user+":"+aux.cancel_reason
            }
            $.queryService.createUpdate("tm_order_base").in("id",ob_id_list)
                .set("cancel_reason",rows[i].cancel_reason) //取消/变更委托原因
                .update();
        }
        var booking_operate_log=common.hashMap(
            "type","修改订舱货代",
            "order_base_no",rows[i].order_base_no,
            "carrier",aux.carrier,
            "require_etd",aux.require_etd,
            "require_eta",aux.require_eta,
            "f_eta",aux.f_eta,
            "f_etd",aux.f_etd,
            "destination_port_free_date",aux.destination_port_free_date,
            "booking_remark",aux.booking_remark,
            "cancel_reason",aux.cancel_reason
        )
        operate_log_list.add(booking_operate_log)
    }
    logmsg("===========操作列表为"+common.toJson(operate_log_list))
    if (operate_log_list.length){
        $.queryService.batchInsert("ob_booking_operate_log",operate_log_list)
    }
    // 1、取消订舱--更新货代等信息为空
    $.queryService.createUpdate("tm_order_base").in("id",ob_id_list)
        .set("carrier",null)
        .set("carrier_id",null)
        .set("require_etd",null)
        .set("require_eta",null)
        .set("destination_port_free_date",null)
        .set("booking_remark",null)
        .set("booking_commission_date",null)
        .set("booking_status","unbooking")  //未订舱
        .set("current_node",null) //初始状态
        .set("shipowner",null) //船公司
        .set("shipowner_id",null) //船公司
        .set("bl_no",null) //提单号
        .set("booking_no",null) //订舱号
        .set("m_vsl_voy",null) //船名船次
        .set("f_vsl_voy",null) //驳船船名船次
        .set("etd",null) //预计开船时间
        .set("destination_port_free_date",null) //目的港免箱期
        .set("early_pickup_date",null) //预计装箱时间
        .set("eta",null) //预计到港时间
        .set("epo",null) //预计开港日期
        .set("epc",null) //预计截港日期
        .set("remark",null) //备注
        .update();

    // 2、取消订舱--插入节点事件
    var insert_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var bl_event_map = common.hashMap();
        bl_event_map.put("bl_event_code","booking_cancel"); //取消订舱委托
        bl_event_map.put("business_type",rows.business_type);  //业务类型
        bl_event_map.put("fob",row.carrier);  //fob
        bl_event_map.put("fob_code",row.carrier_id);  //fob代码
        bl_event_map.put("order_base_id",row.id); //对应基础订单
        bl_event_map.put("data_source","manual"); //数据来源
        bl_event_map.put("identify",$.userName); //身份验证
        insert_list.add(bl_event_map);
    }
    if (insert_list.length>0){
        $.queryService.batchInsert("tm_bl_event", insert_list);
    }

    // 3、变更订舱信息--更新货代和要求信息及订舱状态
    $.queryService.createUpdate("tm_order_base").in("id",ob_id_list)
        .set("carrier",aux.carrier)
        .set("carrier_id",aux.carrier_id)
        .set("require_etd",aux.require_etd)
        .set("require_eta",aux.require_eta)
        .set("f_etd",aux.f_etd)
        .set("f_eta",aux.f_eta)
        .set("destination_port_free_date",aux.destination_port_free_date)
        .set("booking_remark",aux.booking_remark)
        .set("booking_commission_date",common.now())
        .set("booking_status","booking_commission")
        .set("current_node","booking_commission")
        .update();
    //调用订舱委托同步接口
    //common.build_booking_commission_jsonObject($,rows,aux)

    // 4、变更订舱信息--插入节点事件
    var insert_list1 = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var bl_event_map = common.hashMap();
        bl_event_map.put("bl_event_code","booking_commission"); //发起订舱委托
        bl_event_map.put("event_date",common.now());  //要求船期
        bl_event_map.put("business_type",row.business_type);  //业务类型
        bl_event_map.put("fob",row.carrier);  //fob
        bl_event_map.put("fob_code",row.carrier_id);  //fob代码
        bl_event_map.put("port_of_source_location_name",row.port_of_source_location_name);  //起运港
        bl_event_map.put("port_of_source_location_id",row.port_of_source_location_id);  //起运港代码
        bl_event_map.put("port_of_dest_location_name",row.port_of_dest_location_name);  //目的港
        bl_event_map.put("port_of_dest_location_id",row.port_of_dest_location_id);  //目的港
        bl_event_map.put("etd",aux.require_etd);  //预计开船时间
        bl_event_map.put("eta",aux.require_eta);  //预计到港时间
        bl_event_map.put("destination_port_free_date",aux.destination_port_free_date);  //目的港免箱期
        bl_event_map.put("event_received_date",common.now()); //发起订舱委托时间
        bl_event_map.put("remark","货代:"+aux.carrier+";订舱备注:"+aux.booking_remark); //订舱备注
        bl_event_map.put("order_base_id",row.id); //对应基础订单
        bl_event_map.put("data_source","manual"); //数据来源
        bl_event_map.put("identify",$.userName); //身份验证
        insert_list1.add(bl_event_map);
    }
    if (insert_list1.length>0){
        $.queryService.batchInsert("tm_bl_event", insert_list1);
    }

    //5、发送邮件
    // 5.1、构造新货代邮件数据
    /*if (!_isNullOrEmpty(aux.serv_attribute4)) {
        common.designateServprovCreateEmailFunc($,rows,aux);
    }else {
        throw '选择的承运商未维护邮箱地址'
    }*/
    // 5.2、构造原货代数据
    // 5.2.1、按货代分组
    var map_by_serv = common.hashMap();
    for (var i = 0; i < rows.length; i++) {
        if (!map_by_serv[rows[i].carrier]) {
            var list1 = common.arrayList();
            list1.add(rows[i])
            map_by_serv[rows[i].carrier] = list1;
        }else {
            map_by_serv[rows[i].carrier].add(rows[i])
        }
    }
    // 5.2.2、分别发送取消邮件
    for (var key in map_by_serv) {
        var map = common.hashMap();
        map_by_serv.get(key)[0].require_etd = _isNullOrEmpty(map_by_serv.get(key)[0].require_etd) ? map_by_serv.get(key)[0].require_etd : common.getDateStr(map_by_serv.get(key)[0].require_etd);
        map_by_serv.get(key)[0].require_eta = _isNullOrEmpty(map_by_serv.get(key)[0].require_eta) ? map_by_serv.get(key)[0].require_eta : common.getDateStr(map_by_serv.get(key)[0].require_eta);
        map.put("carrier",map_by_serv.get(key)[0].carrier);
        map.put("carrier_id",map_by_serv.get(key)[0].carrier_id);
/*
        map.put("serv_attribute4",map_by_serv.get(key)[0].servprov_email);
*/
        map.put("require_etd",map_by_serv.get(key)[0].require_etd);
        map.put("require_eta",map_by_serv.get(key)[0].require_eta);
        map.put("destination_port_free_date",map_by_serv.get(key)[0].destination_port_free_date);
        map.put("booking_remark",map_by_serv.get(key)[0].booking_remark);
        var cancel_reason = aux.cancel_reason;
        //common.designateServprovCancelEmailFunc($,map_by_serv.get(key),map,cancel_reason);
    }
    // 3、更新新货代
    $.queryService.batchUpdate("tm_order_base", rows, "carrier","carrier_id");

    response.code = "none";
    response.message = "更新成功";
}
//打开订舱委托记录的panel
actions.tmBookingOperateLogOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    //构造panel的空数组数据
    var list=$.queryService.select("ob_booking_operate_log").eq("order_base_no",row.order_base_no).orderBy("insert_date", "DESC").findAll();

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'BookingOperateLogOpenPanel',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'BookingOperateLogOpenPanel.showDialog',
        'rawEventData': 'data'
    }))
}
//基础订单-批量更新明细--打开panel
actions.tmOblBatchUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("=====勾选明细数据为"+common.toJson(rows))
    rows.forEach(function (row) {
        var list=$.queryService.select("tm_shipment_line").eq("order_base_line_id",row.id).findAll("id")
        if(list.length){
            //throw "行号为"+row.order_base_line_xid+"的基础订单行号已生成运单,不能更新明细"
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tmOblBatchUpdateOpenPanel.line_no_have_shipment_line", [row.order_base_line_no], "默认内容");
        }
        if (row.scp_deleted=="Y"){
            //throw "行号为"+row.order_base_line_xid+"的基础订单行号已有删除标识,不能更新"
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tmOblBatchUpdateOpenPanel.line_no_have_deleted_identify", [row.order_base_line_no], "默认内容");
        }
    })
    var map = common.hashMap();
    if (scpListIsNullOrEmpty(rows)) {
        //throw '请勾选明细数据'
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmOblBatchUpdateOpenPanel.select_line_data");
    }else {
        if (rows.length>1){
            map.put("sour__name","")
            map.put("dest__name","")
            map.put("_TX_CODE","I")
        }else{
            map=rows[0]
        }
    }
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'oblBatchUpdatePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'oblBatchUpdatePanel.showDialog',
        'rawEventData': 'data'
    }))
}
//基础订单明细--批量更新
actions.tmOblBatchUpdatePanelSubmit = function($,namespace, request, response) {

    var aux = request.body.aux;
    //填写的始发地目的地
    var oblBatchUpdatePanel = aux.oblBatchUpdatePanel;
    //勾选的明细数据
    var rows = aux.rows;
    //是否全选
    var selectAll = aux.selectAll;
    //头数据
    var headrows = aux.headrows;

    //明细行id
    var obl_id_list=common.arrayList()
    //基础订单id
    var ob_id_list=common.arrayList()
    rows.forEach(function (row) {
        obl_id_list.add(row.id)
    })
    headrows.forEach(function (head) {
        ob_id_list.add(head.id)
    })
    if (selectAll){
        //如果为全选,那么需要添加后面页的数据
        var linesDataOther = $.queryService.select("tm_order_base_line_query").in("order_base_id",ob_id_list).notIn("id",obl_id_list).ne("scp_deleted","Y").findAll("id");
        linesDataOther.forEach(function (lineData) {
            obl_id_list.add(lineData.id)
        })
    }
    logmsg("======aux的值为"+common.toJson(oblBatchUpdatePanel))
    //构造更新语句
    var update = $.queryService.createUpdate("tm_order_base_line").in("id",obl_id_list);
    update.set("source_location_id",oblBatchUpdatePanel.source_location_id)
    update.set("source_location_province",oblBatchUpdatePanel.sour__province)
    update.set("source_location_city",oblBatchUpdatePanel.sour__city)
    update.set("dest_location_id",oblBatchUpdatePanel.dest_location_id)
    update.set("dest_location_province",oblBatchUpdatePanel.dest__province)
    update.set("dest_location_city",oblBatchUpdatePanel.dest__city)
    update.set("dest_location_detail",oblBatchUpdatePanel.dest__description)
    update.update();

    //返回信息
    response.code = "none";
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tmOblBatchUpdatePanelSubmit.success");

}
//基础订单明细-回退发货通知明细
actions.tm_back_shipment_advice_lines = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("=====勾选的数据为"+common.toJson(rows))
    /*
    * 1.已发放数量不为0，说明已生成运输订单，不能回退
    * 2.回退逻辑：对应基础订单的总功率需要减去功率*Qty,总片数减去明细的qty，部分回退状态也要进行修改，如果没有明细直接删除此基础订单
    * 3.对应发货通知明细逻辑修改：更新对应的发放数量和已发放数量以及发货通知的状态和总功率、总片数
    * */
    //基础订单gid列表
    var order_base_id_list = common.arrayList();
    //可能会删除的基础订单的id列表
    var order_base_id_delete_list = common.arrayList();
    //发货通知gid列表
    var shipping_advice_id_list = common.arrayList();
    var shipping_advice_line;
    var update_list=common.arrayList()
    var order_base_id_map=common.hashMap()
    rows.forEach(function (row) {
        if (row.scp_deleted!='Y'){
            if(!common.isNullOrEmpty(order_base_id_map.get(row.order_base_id))){
                if(order_base_id_map.get(row.order_base_id).booking_status=='unbooking' && (order_base_id_map.get(row.order_base_id).status=='release_cancel' || order_base_id_map.get(row.order_base_id).status=='new') ){
                    var bl_event_list=$.queryService.select("tm_bl_event").eq("order_base_id",row.order_base_id).orderBy("insert_date","DESC").findAll("bl_event_code");
                    if (bl_event_list.length>0){
                        for (var j = 0; j < bl_event_list.length; j++) {
                            if(bl_event_list[j].bl_event_code=='booking_commission'){
                                //throw row.order_base_gid+'订单已生成订舱委托事件,不能回退'
                                throw row.order_base_no+$.getProject().getMessageSourceAccessor().getMessage("response.tm_back_shipment_advice_lines.booking_commission_already");
                            }else if(bl_event_list[j].bl_event_code=='booking_cancel'){
                                break;
                            }
                        }
                    }
                }else {
                    //throw row.order_base_gid+'订单已订舱或者已发放,不能回退'
                    throw order_base_id_map.get(row.order_base_id).order_base_no+$.getProject().getMessageSourceAccessor().getMessage("response.tm_back_shipment_advice_lines.booking_commission_or_released");

                }
            }else{
                //没有此基础订单下的值
                var ob_list=$.queryService.select("tm_order_base").eq("id",row.order_base_id).findAll("booking_status","status","order_base_no")
                order_base_id_map.put(row.order_base_id,ob_list[0])
                var bl_event_list=$.queryService.select("tm_bl_event").eq("order_base_id",row.order_base_id).orderBy("insert_date","DESC").findAll("bl_event_code");
                if(order_base_id_map.get(row.order_base_id).booking_status=='unbooking' && (order_base_id_map.get(row.order_base_id).status=='release_cancel' || order_base_id_map.get(row.order_base_id).status=='new') ){
                    if (bl_event_list.length>0){
                        for (var k = 0; k < bl_event_list.length; k++) {
                            if(bl_event_list[k].bl_event_code=='booking_commission'){
                                //throw row.order_base_gid+'订单已生成订舱委托事件,不能回退'
                                throw row.order_base_no+$.getProject().getMessageSourceAccessor().getMessage("response.tm_back_shipment_advice_lines.booking_commission_already");

                            }else if(bl_event_list[k].bl_event_code=='booking_cancel'){
                                break;
                            }
                        }
                    }
                }else {
                    //throw row.order_base_gid+'订单已订舱或者已发放,不能回退'
                    throw order_base_id_map.get(row.order_base_id).order_base_no+$.getProject().getMessageSourceAccessor().getMessage("response.tm_back_shipment_advice_lines.booking_commission_or_released");

                }
            }
        }

        if(row.released_qty!=0){
            //throw '已生成运输订单,不能回退!'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_back_shipment_advice_lines.generate_order_release");
        }else{
            //1.添加基础订单gid列表
            order_base_id_list.add("'"+row.order_base_id+"'")
            order_base_id_delete_list.add(row.order_base_id)
            //2.添加发货通知id列表
            shipping_advice_id_list.add("'"+row.shipping_advice_id+"'")

            //3.处理发货通知明细
            shipping_advice_line= $.queryService.select("tm_scp_shipping_advice_line").eq("shipping_advice_id",row.shipping_advice_id).findAll()[0]
            shipping_advice_line.released_qty-=row.qty
            shipping_advice_line.unreleased_qty+=row.qty
            shipping_advice_line.released_pallets-=row.pallets
            shipping_advice_line.unreleased_pallets+=row.pallets
            $.queryService.update("tm_scp_shipping_advice_line",shipping_advice_line,"released_qty","unreleased_qty","released_pallets","unreleased_pallets")
            //回退之后删除此基础订单明细
            $.queryService.delete("tm_order_base_line").eq("id",row.id).execute()
        }
    })
    //1.基础订单头处理
    var sql="select order_base_id,sum(qty) qty ,sum(released_qty) released_qty,sum(unreleased_qty) unreleased_qty,sum(released_pallets) released_pallets,sum(unreleased_pallets) unreleased_pallets,sum(pallets) pallets,sum(qty*power) power " +
        "from tri_tm_order_base_line where scp_deleted!='Y' and  order_base_id in "+order_base_id_list.toString().replace("[","(").replace("]",")")+ " group by order_base_id"
    var datas=$.queryService.jdbcTemplate.queryForList(sql);
    logmsg("===分组数据为"+common.toJson(datas))
    update_list.clear()
    //如果没有明细直接删除此订单
    if (datas.length==0){
        $.queryService.delete("tm_order_base").in("id",order_base_id_delete_list).execute()
    }
    datas.forEach(function (data) {
        if (data.qty==0){
            //订单全部回退，删除此订单
            $.queryService.delete("tm_order_base_query").eq("id",data.ORDER_BASE_ID).execute()
            $.queryService.delete("tm_order_base_line").eq("order_base_id",data.ORDER_BASE_ID).execute()
        }else if(data.qty.toString()>0){
            //没有全部回退
            if (data.qty.toString()==data.released_qty.toString()){
                //更新状态为全部发放
                data.status='released'
            }else if((parseFloat(data.released_qty.toString())<parseFloat(data.qty.toString())) && data.released_qty.toString()>0){
                data.status='partial_released'
            }else if(data.released_qty.toString()==0){
                data.status='new'
            }
            data.total_mw = scpStrIsNullOrEmpty(data.power) ? 0 : (data.power/1000000).toFixed(4);
            $.queryService.createUpdate("tm_order_base")
                .eq("id",data.ORDER_BASE_ID)
                .set("status",data.status)
                .set("qty",data.qty)
                .set("total_mw",data.total_mw)
                .set("power",data.power)
                .set("pallets",data.pallets)
                .update();
        }
    })
    update_list.clear()
    //2.发货通知头处理
    sql="select shipping_advice_id,nvl(sum(qty),0) qty ,nvl(sum(released_qty),0) released_qty,nvl(sum(unreleased_qty),0) unreleased_qty,sum(released_pallets) released_pallets,sum(unreleased_pallets) unreleased_pallets " +
        "from tri_tm_scp_shipping_advice_line where  scp_deleted!='Y' and shipping_advice_id in "+shipping_advice_id_list.toString().replace("[","(").replace("]",")")+ " group by shipping_advice_id"
    datas=$.queryService.jdbcTemplate.queryForList(sql);
    datas.forEach(function (data) {
        if (data.released_qty.toString() == '0'){
            data.status='release_cancel'
        }else if(data.released_qty.toString() > '0' && (parseFloat(data.released_qty.toString())<parseFloat(data.qty.toString()))){
            data.status='partial_released'
        }else if(data.released_qty.toString()==data.qty.toString()){
            data.status='released'
        }
        $.queryService.createUpdate("tm_scp_shipping_advice")
            .eq("id",data.shipping_advice_id)
            .set("status",data.status)
            .set("released_qty",data.released_qty)
            .set("unreleased_qty",data.unreleased_qty)
            .update();
    })
    response.code = "none";
    response.message =  $.getProject().getMessageSourceAccessor().getMessage("response.tm_back_shipment_advice_lines.back_success");
}
//基础订单明细-打开更新结算公司
actions.tm_batch_update_sp_lines_open = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    var ob_list = aux.ob_list;
    var selectAll = aux.selectAll;
    if (rows.length>1){
        rows[0].ac_set=""
        rows[0]._TX_CODE="I"
    }
    rows.forEach(function (row) {
        if (row.scp_deleted=='Y'){
            //throw  '基础订单行号为'+row.order_base_line_xid+"的明细已有删除标识,不能更新结算公司"
            throw  $.getProject().getMessageSourceAccessor().getMessage("response.tm_batch_update_sp_lines_open.have_deleted_sync", [row.order_base_line_no], "默认内容");
        }
    })

    var ob_id_hashSet=new java.util.HashSet()
    rows.forEach(function (row) {
        ob_id_hashSet.add(row.order_base_id)
    })

    //检查是否有已发放和未发放的混合勾选操作
    var check_ob_map = common.hashMap();
    var count_new = 0;
    var count_released = 0;
    rows.forEach(function (row) {
        if (!check_ob_map[row.order_base_id]) {
            for (var i = 0; i < ob_list.length; i++) {
                if (ob_list[i].id == row.order_base_id) {
                    check_ob_map.put(row.order_base_id,ob_list[i]);
                    break;
                }
            }
        }
        logmsg("===========check_ob_map==========" + check_ob_map);
        if (!check_ob_map[row.order_base_id]) {
            //throw '出错，请刷新后重试'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_batch_update_sp_lines_open.refresh");
        }else {
            if (check_ob_map[row.order_base_id].status == 'new' || check_ob_map[row.order_base_id].status == 'release_cancel') {
                count_new++;
            }else {
                count_released++;
            }
        }
    })
    logmsg("===========count_new==========" + count_new);
    logmsg("===========count_released==========" + count_released);
    if (count_new > 0 && count_released > 0) {
        //throw '已发放的基础订单的明细，不能批量操作修改结算公司，请单独操作'
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_batch_update_sp_lines_open.alone_operate");
    }else if (count_new == 0 && count_released == 0) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_batch_update_sp_lines_open.refresh");

    }
    if (count_released > 0 && count_new == 0) {
        // 全部是已发放的基础订单，直接同步并提示
        var msg = '';
        ob_id_hashSet.forEach(function (ob_id) {
            var ac_set = check_ob_map[ob_id].clearing_company;
            if (_isNullOrEmpty(ac_set)) {
                //查询已发放明细的结算公司信息
                var select_acset_line_sql = "select ac_set from tri_tm_order_base_line where order_base_id = '"+ ob_id +"' and released_qty > 0 and ac_set is not null order by insert_date desc";
                var select_acset_line = $.queryService.jdbcTemplate.queryForList(select_acset_line_sql);
                if (select_acset_line.length > 0) {
                    ac_set = select_acset_line[0].ac_set;
                    $.queryService.createUpdate("tm_order_base").eq("id",ob_id).set("clearing_company",ac_set).update()
                }
            }
            var update_sql = "UPDATE tri_tm_order_base_line SET ac_set='"+ ac_set +"' " +"'WHERE (order_base_id = '"+ ob_id +"' ) AND (ac_set <> '"+ ac_set +"' or ac_set is null) and scp_deleted <> 'Y' and (released_qty <= 0 or released_qty is null)"
            logmsg("===========update_sql==========" + update_sql);
            $.queryService.jdbcTemplate.update(update_sql)
            //msg = msg + "基础订单["+ (_isNullOrEmpty(ob_id) ? '' : ob_id.toString().replace("TRINA.","")) +"]下明细结算公司已同步为["+ ac_set +"]，BU已同步为["+ bu +"];\n\t";
            msg+=$.getProject().getMessageSourceAccessor().getMessage("response.tm_batch_update_sp_lines_open.clearing_company_sync", [check_ob_map[ob_id].order_base_no,ac_set], "默认内容");
        })
        response.setCode('refresh');
        response.setMessageDurative(true);
        response.setMessage(msg);
    }else {
        logmsg("====打开panel"+common.toJson(rows[0]))
        response.setCode('dataset')
        response.appendCode('raw_event')
        response.appendData({
            'name': 'reservoir_area_data',
            'value': rows[0]
        })
        response.appendData(common.arrayList({
            'rawEventName': 'reservoir_area_data.showDialog',
            'rawEventData': 'data'
        }))
    }
}
//基础订单明细-批量更新结算公司-确认
actions.tm_batch_update_ac_set = function($,namespace, request, response) {
    var aux = request.body.aux;
    var ac_set=aux.ac_set.ac_set
    logmsg("=====选择的数据为"+common.toJson(aux))
    if (common.isNullOrEmpty(ac_set)){
        //throw '结算公司必填！'
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_batch_update_ac_set.ac_set_not_empty");
    }
    //明细数据
    var rows=aux.rows
    logmsg("========rows的长度为"+rows.length)
    logmsg("========rows为"+common.toJson(rows))
    var selectAll=aux.selectAll
    //基础订单数据
    var headrows=aux.headrows
    if (selectAll){
        //全选,则把未勾选的明细也添加上
        var ob_id_list=common.arrayList()
        headrows.forEach(function (head) {
            ob_id_list.add(head.id)
        })
        var obl_id_list=common.arrayList()
        rows.forEach(function (row) {
            obl_id_list.add(row.id)
        })
        var other_obl_list=$.queryService.select("tm_order_base_line_query").in("order_base_id",ob_id_list).notIn("id",obl_id_list).findAll()
        rows.addAll(other_obl_list)
    }
    logmsg("========newrows的长度为"+rows.length)
    logmsg("========newrows为"+common.toJson(rows))

    //按基础订单号分组,把基础订单号下的明细的结算公司和bu一起更新
    var map = rows.stream().collect(Collectors.groupingBy(function (row) {
        return row.order_base_id
    }));
    map.forEach(function (key,list) {
        var list=$.queryService.select("tm_order_base").eq("id",key).findAll("order_base_no","status","push_cms")
        if (list.length){
            if(list[0].status =='partial_released' || list[0].status =='released'){
                //throw "基础订单号为"+list[0].order_base_xid+"已发放,不能更新结算公司"
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_batch_update_ac_set.released_not_update_ac_set",[list[0].order_base_no],'默认内容');
            }
        }
        $.queryService.createUpdate("tm_order_base_line").eq("order_base_id", key).ne("scp_deleted","Y")
            .set("ac_set", ac_set)
            .update()
        //更新基础订单头的clearing_company和bu
        $.queryService.createUpdate("tm_order_base").eq("id", key)
            .set("clearing_company", ac_set)
            .update()
        //更新订单上的结算公司和bu
        $.queryService.createUpdate("tm_order_release").eq("order_base_id", key)
            .set("clearing_company", ac_set)
            .update()
    })
    response.code = "none";
    response.message = "更新成功";
}
/*基础订单明细-批量更新账套*/
actions.tm_batch_update_new_ac_set_open = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    var ob_list = aux.ob_list;
    var selectAll = aux.selectAll;
    logmsg("===========ob_list==========" + ob_list);
    logmsg("===========selectAll==========" + selectAll);
    if (rows.length>1){
        rows[0].new_ac_set=""
    }
    rows.forEach(function (row) {
        if (row.scp_deleted=='Y'){
            //throw  '基础订单行号为'+row.order_base_line_xid+"的明细已有删除标识,不能更新结算公司"
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_batch_update_new_ac_set_open.delete_not_update_ac_set",[row.order_base_line_no], "默认内容");
        }
    })

    var ob_id_hashSet=new java.util.HashSet()
    rows.forEach(function (row) {
        ob_id_hashSet.add(row.order_base_id)
    })
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'BatchUpdateNewAcSetPanel',
        'value': rows[0]
    })
    response.appendData(common.arrayList({
        'rawEventName': 'BatchUpdateNewAcSetPanel.showDialog',
        'rawEventData': 'data'
    }))
}
//基础订单明细-批量更新账套
actions.tmBatchUpdateNewAcSetPanelSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows=aux.rows
    var BatchUpdateNewAcSetPanel=aux.BatchUpdateNewAcSetPanel
    if (common.isNullOrEmpty(BatchUpdateNewAcSetPanel.new_ac_set)){
        //throw '账套必填！'
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmBatchUpdateNewAcSetPanelSubmit.new_ac_set_not_empty");
    }
    logmsg("=======new_ac_set========" + BatchUpdateNewAcSetPanel.new_ac_set);
    var obl_id_list=common.arrayList()
    rows.forEach(function (row){
        obl_id_list.add(row.id)
    })
    logmsg("=======order_base_list========" + obl_id_list);

    $.queryService.createUpdate("tm_order_base_line").in("id", obl_id_list)
        .set("new_ac_set", BatchUpdateNewAcSetPanel.new_ac_set).update()
    response.message=$.getProject().getMessageSourceAccessor().getMessage("response.tmBatchUpdateNewAcSetPanelSubmit.success");
}

//基础订单明细-添加至运单-打开panel
actions.tm_add_to_shipment_open = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var order_base_id_list=common.arrayList()
    var set = new java.util.HashSet();
    rows.forEach(function (row) {
        if (row.scp_deleted=='Y'){
            //throw  '基础订单行号为'+row.order_base_line_xid+"的明细已有删除标识,不能添加至运单"
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_add_to_shipment_open.deleted_identify", [row.order_base_line_no], "默认内容");
        }
        order_base_id_list.add(row.order_base_id)
        set.add(row.order_base_id)
    })
    if (set.size()>1){
        //throw '只能勾选一条基础订单的明细'
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_add_to_shipment_open.only_one_ob_data");
    }
    var datas=$.queryService.select("tm_shipment_query").in("order_base_id",order_base_id_list).findAll("shipment_no")

    response.setCode('dataset')
    response.appendCode('raw_event')
    if (datas.length<=0){
        //throw '根据勾选的订单没有查询到对应的运单,请检查'
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_add_to_shipment_open.select_ob_no_shipment");
    }
    response.appendData({
        'name': 'shipment_no_data',
        'value': null
    })
    response.appendData(common.arrayList({
        'rawEventName': 'shipment_no_data.showDialog',
        'rawEventData': 'data'
    }))
}

//基础订单明细-添加至运单-确认(选择运单之后添加至运单明细和订单明细)
actions.tm_add_to_shipment_line = function($,namespace, request, response) {
    logmsg("=======添加至运单开始")
    var aux=request.body.aux
    var shipment_no=aux.shipment_no_data.shipment_no
    var rows=aux.rows
    var shipment_line_list=common.arrayList()
    var orl_list=common.arrayList()
    var shipment=$.queryService.select("tm_shipment_query").eq("shipment_no",shipment_no).find()
    logmsg("=======添加至运单的运单信息为"+common.toJson(shipment))
    var ob_gid_set = new java.util.HashSet()
    var index_i=0
    var selectAll=aux.selectAll
    //基础订单数据
    var headrows=aux.headrows
    if (selectAll){
        //全选,则把未勾选的明细也添加上
        var ob_id_list=common.arrayList()
        headrows.forEach(function (head) {
            ob_id_list.add(head.id)
        })
        var obl_id_list=common.arrayList()
        rows.forEach(function (row) {
            obl_id_list.add(row.id)
        })
        var other_obl_list=$.queryService.select("tm_order_base_line_query").in("order_base_id",ob_id_list).notIn("id",obl_id_list).findAll()
        rows.addAll(other_obl_list)
    }
    logmsg("====rows的长度为"+rows.length)
    //根据勾选的基础订单明细生成对应的运单明细
    var count=0
    var shipment_total_power=0
    var shipment_unreleased_qty=0
    rows.forEach(function (row) {
        //更新基础订单发放状态时用
        ob_gid_set.add(row.order_base_id)
        var ob=$.queryService.select("tm_order_base_query").eq("id",row.order_base_id).find()
        logmsg("=======添加至运单的运单勾选明细信息为"+common.toJson(row))
        if (row.unreleased_qty<=0 ){
            //throw  '基础订单行号为'+row.order_base_line_xid+'的发放数量必须大于0'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_add_to_shipment_line.unreleased_qty_gt_zero", [row.order_base_line_no], "默认内容");
        }
        if (row.unreleased_qty>row.qty){
            //throw  '基础订单行号为'+row.order_base_line_xid+'的发放数量不能大于Qty'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_add_to_shipment_line.unreleased_qty_not_gt_qty", [row.order_base_line_no], "默认内容");
        }
        var total_released_qty = parseInt(row.unreleased_qty.toString()) + (common.isNullOrEmpty(row.released_qty) ? 0 : row.released_qty);
        if (total_released_qty > row.qty) {
            //throw '基础订单明细：[' + row.order_base_line_xid + ']，填写的发放数量不能大于未发放数量';
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_add_to_shipment_line.unreleased_qty_not_gt_released_qty", [row.order_base_line_no], "默认内容");
        }
        if (row.inco_term!=shipment.inco_term){
            //throw  '基础订单行号为'+row.order_base_line_xid+'的贸易条款['+row.inco_term_gid+']和要添加运单的贸易条款['+shipment.inco_term_gid+']不一致,请检查'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_add_to_shipment_line.different_inco_term", [row.order_base_line_no,row.inco_term,shipment.inco_term], "默认内容");

        }
        if (row.ac_set!=shipment.clearing_company){
            //throw  '基础订单行号为'+row.order_base_line_xid+'账套['+row.ac_set+']和要添加运单的结算公司['+shipment.attribute3+']不一致,请检查'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_add_to_shipment_line.different_clearing_company", [row.order_base_line_no,row.ac_set,shipment.clearing_company], "默认内容");
        }
        //如果功率大于0,更新运输订单和运单上的总功率
        var total_power=0
        if (row.power>0){
            total_power=row.power * row.unreleased_qty
        }
        shipment_total_power+=total_power
        shipment_unreleased_qty+=row.unreleased_qty
        logmsg("====明细总功率为"+total_power)
        //运输订单信息
        var orrs=$.queryService.select("tm_order_release").eq("order_base_id",row.order_base_id).findAll("total_mw","qty","customer_name","pi_no","early_pickup_date","order_no")
        if (orrs.length){
            $.queryService.createUpdate("tm_order_release").eq("order_base_id",row.order_base_id).set("total_mw",orrs[0].total_mw+total_power).set("qty",orrs[0].qty+row.unreleased_qty).update()
        }else{
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_add_to_shipment_line.ob_no_order_release", [ob.order_base_no], "默认内容");
        }
        //每托片数大于0时,计算总托盘数
        if (row.qty_per_pallet>0){
            //每托片数大于0
            var multiple = Math.ceil(parseInt(row.unreleased_qty.toString())/parseInt(row.qty_per_pallet.toString())) //倍数-向上取整
            if (multiple >= row.unreleased_pallets) {
                //如果计算的托盘数大于等于未发放托盘数,那么使用未发放托盘数
                row.packaging_unit_count = row.unreleased_pallets
            }else {
                row.packaging_unit_count=multiple
            }
        }
        //发放数量计算
        var qty_item=$.queryService.select("tm_order_base_line").eq("id",row.id).find()
        /*构造运单明细*/
        var insert_map=common.hashMap()
        insert_map.put("order_base_line_id",row.id)
        insert_map.put("lot_no",row.lot_no)
        insert_map.put("qty",row.unreleased_qty)
        insert_map.put("pallets",row.unreleased_pallets)
        insert_map.put("product_id",row.product_id)
        insert_map.put("product_name",row.product_name)
        insert_map.put("product_code",row.product_code)
        insert_map.put("product_type",row.product_type)
        if (shipment.shipment_type=='3'){
            insert_map.put("source_location_id",ob.port_of_source_location_id)
            insert_map.put("dest_location_id",ob.port_of_dest_location_id)
        }else if(shipment.shipment_type=='4'){
            insert_map.put("source_location_id",ob.port_of_dest_location_id)
            insert_map.put("dest_location_id",row.dest_location_id)
        }else if(shipment.shipment_type=='2'){
            insert_map.put("source_location_id",row.source_location_id)
            insert_map.put("dest_location_id",ob.port_of_source_location_id)
        }else{
            insert_map.put("source_location_id",row.source_location_id)
            insert_map.put("dest_location_id",row.dest_location_id)
        }
        insert_map.put("insert_date",$.now())
        insert_map.put("insert_user",$.userName)
        insert_map.put("free_qty",row.free_qty)
        insert_map.put("power",row.power)
        insert_map.put("current_grading",row.current_grading)
        insert_map.put("so",row.so)
        insert_map.put("so_line_no",row.so_line_no)
        insert_map.put("customer_pi",row.gpi_no)
        insert_map.put("reservoir_area",row.reservoir_area)
        insert_map.put("reservoir_area_id",row.reservoir_area_id)
        insert_map.put("reservoir_area_code",row.reservoir_area_code)
        insert_map.put("warehouse_id",row.warehouse_id)
        insert_map.put("warehouse_name",row.warehouse_name)
        insert_map.put("warehouse_refer_code",row.warehouse_refer_code)

        shipment_line_list.add(insert_map)
        //添加订单明细
        var orl_map=common.hashMap()
        logmsg("=====此时row为"+common.toJson(row))
        var length=0
        var lengths=$.queryService.select("tm_order_release_line").eq("order_base_id",ob.id).findAll()
        if (lengths.length){
            length=lengths.length
        }
        length+=count
        var order_release_line_xid = orrs[0].order_no + '-' + common.PrefixInteger(length+1,3);
        orl_map.put("order_release_line_no",order_release_line_xid)
        orl_map.put("order_release_id",orrs[0].id)
        orl_map.put("order_base_line_id",row.order_base_line_id)
        orl_map.put("order_base_line_no",row.order_base_line_no)
        orl_map.put("free_qty",row.free_qty)
        orl_map.put("weight",row.weight_per_pallet)
        orl_map.put("volume",row.volume_per_pallet)
        orl_map.put("pallets",row.unreleased_pallets)
        orl_map.put("qty",row.unreleased_qty)
        orl_map.put("lot_no",row.lot_no)
        orl_map.put("power",(_isNullOrEmpty(row.power) ? 0 : row.power))
        orl_map.put("insert_user",$.userName)
        orl_map.put("reservoir_area",row.reservoir_area)
        orl_map.put("reservoir_area_id",row.reservoir_area_id)
        orl_map.put("reservoir_area_code",row.reservoir_area_code)
        orl_map.put("warehouse_id",row.warehouse_id)
        orl_map.put("warehouse_name",row.warehouse_name)
        orl_map.put("warehouse_code",row.warehouse_code)
        orl_list.add(orl_map)
        index_i++
        count++
        row.released_qty=qty_item.released_qty+row.unreleased_qty
        row.unreleased_qty=qty_item.unreleased_qty-row.unreleased_qty
    })
    //更新运单的总功率和qty
    $.queryService.createUpdate("tm_shipment").eq("id",shipment.id).set("power",shipment.power+shipment_total_power).set("qty",shipment.qty+shipment_unreleased_qty).update()
    //插入运单明细
    if (shipment_line_list.length){
        logmsg("======运单明细为"+common.toJson(shipment_line_list))
        $.queryService.batchInsert("tm_shipment_line", shipment_line_list);
    }
    //插入订单明细
    if (orl_list.length){
        logmsg("======订单明细为"+common.toJson(orl_list))
        $.queryService.batchInsert("tm_order_release_line", orl_list);
    }

    //更新基础订单明细的发放数量
    logmsg("=====row为"+common.toJson(rows))
    $.queryService.batchUpdate("tm_order_base_line",rows,"unreleased_qty","released_qty");
    ob_gid_set.forEach(function (order_base_gid) {
        /*var select_obl_sql = "select sum(released_qty) as released_sum,sum(unreleased_qty) as unreleased_sum,sum(QTY) as qty_sum from tri_order_base_line where scp_deleted!='Y' and order_base_gid = '"+ order_base_gid +"'";
        logmsg("======select_obl_sql======" + select_obl_sql);
        var select_obl_list = $.queryService.jdbcTemplate.queryForList(select_obl_sql);
        logmsg("======select_obl_list======" + select_obl_list);*/
        var select_obl_list=$.queryService.select("tm_obl_qty_sum").eq("order_base_id",order_base_gid).findAll()
        if (select_obl_list.size() <= 0) {
            //throw '出错，请联系管理员处理'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_add_to_shipment_line.please_contact_admin");
        }else {
            if (select_obl_list[0].released_sum.toString() == select_obl_list[0].qty_sum.toString()) {
                // 全部发放
                $.queryService.createUpdate("tm_order_base").eq("id",order_base_gid).set("released_qty",select_obl_list[0].qty_sum).set("unreleased_qty",0).set("status","released").update();
            }else if (select_obl_list[0].unreleased_sum.toString() == select_obl_list[0].qty_sum.toString()) {
                // 未发放
                $.queryService.createUpdate("tm_order_base").eq("id",order_base_gid).set("released_qty",select_obl_list[0].released_sum).set("unreleased_qty",select_obl_list[0].unreleased_sum).set("status","new").update();
            }else {
                // 部分发放
                $.queryService.createUpdate("tm_order_base").eq("id",order_base_gid).set("released_qty",select_obl_list[0].released_sum).set("unreleased_qty",select_obl_list[0].unreleased_sum).set("status","partial_released").update();
            }
        }
    })

    //调用装车计划接口(添加条件为出库结果为否)
   /* var shipments= $.queryService.select("shipment_query").eq("shipment_xid",shipment_o).findAll()
    if ((shipments[0].attribute_number4=="1" || shipments[0].attribute_number4=="3") && shipments[0].is_outgoing=='0'){
        common.resolve_loading_plan_result($,shipments)
    }else if(shipments[0].attribute_number4=="2"){
        var order_relase_gid_list=$.queryService.select("order_movement").eq("shipment_gid","TRINA."+shipment_o).findAll("order_release_gid")
        if (order_relase_gid_list.length){
            var gid_list= $.queryService.select("order_movement_query").eq("order_release_gid",order_relase_gid_list[0].order_release_gid).ne("shipment_gid","TRINA."+shipment_o).ne("sm__attribute_number4","4").findAll("shipment_gid")
            if (gid_list.length){
                shipments= $.queryService.select("shipment_query").eq("shipment_gid",gid_list[0].shipment_gid).eq("is_outgoing","0").findAll()
                if (shipment.length){
                    common.resolve_loading_plan_result($,shipments)
                }
            }
        }
    }*/
    logmsg("=======添加至运单结束")
    response.code = "none";
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_add_to_shipment_line.add_success");


}

//基础订单-获取仓库信息
actions.tm_get_warehouse_info = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    var line_list=$.queryService.select("tm_order_base_line").eq("order_base_id",row.id).findAll("order_base_line_no","lot_no","id","scp_deleted","version")
    line_list.forEach(function (line) {
        line.put("pBatch",line.lot_no)
    })
    //调用柜号获取仓库信息接口
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    var result=adapterProtocolService.outputs(null,"get_warehouse_info_by_lot", line_list);
    var datas =JSON.parse(result).data
    logmsg("=====仓库信息接口返回数据为"+result)
    var interface_log_map = common.hashMap();
    try {
        datas.forEach(function (data) {
            var o_warehouse = scpStrIsNullOrEmpty(JSON.parse(data.x_return_mesg).o_warehouse) ? null : JSON.parse(data.x_return_mesg).o_warehouse
            var o_whseid = scpStrIsNullOrEmpty(JSON.parse(data.x_return_mesg).o_whseid) ? null : JSON.parse(data.x_return_mesg).o_whseid
            var p_batch = scpStrIsNullOrEmpty(JSON.parse(data.x_return_mesg).p_batch) ? null : JSON.parse(data.x_return_mesg).p_batch
            logmsg("==========仓库名称为"+o_warehouse+"===========仓库代码为"+o_whseid)
            if (o_warehouse != null) {
                var o_warehouse_list = o_warehouse.split('-');
                //仓库名称
                o_warehouse = o_warehouse_list[o_warehouse_list.length-1]
                var location_list = $.queryService.select("md_location").eq("name", o_warehouse).findAll("id")
                if (location_list.length <= 0) {
                    //throw '返回的仓库不正确'
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_get_warehouse_info.wrong_warehouse");
                } else {
                    //更新的基础订单明细字段
                    line_list.forEach(function (line){
                        if (line.lot_no==p_batch){
                            line.put("source_location_id",location_list[0].id)
                            line.put("reservoir_area",o_warehouse)
                            line.put("reservoir_area_id",location_list[0].id)
                            line.put("reservoir_area_code",location_list[0].code)
                            $.queryService.update("tm_order_base_line", line,"source_location_id","reservoir_area","reservoir_area_id","reservoir_area_code")
                            var shipment_list_list=$.queryService.select("tm_shipment_line").eq("order_base_line_id",line.id).findAll()
                            //更新运单明细的始发地
                            if (shipment_list_list.length){
                                shipment_list_list[0].source_location_id=location_list[0].id
                                $.queryService.update("tm_shipment_line", shipment_list_list[0], "source_location_id")
                            }

                        }
                    })
                }
            }
        })
    } catch (e) {
        interface_log_map.put("error_message",e);	//异常信息
    }
    if(JSON.parse(result).bizcode=='10000'){
        //调用成功
        interface_log_map.put("interface_status","10");	//接口状态-正常
    }else{
        //调用失败
        interface_log_map.put("error_message",JSON.parse(result).bizmsg);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    interface_log_map.put("interface_code","get_warehouse_info_by_lot");	//接口代码
    interface_log_map.put("interface_name","根据lot号获取仓库信息接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","WMS");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data",common.toJson(line_list));	//请求报文
    interface_log_map.put("response_data",result);	//响应报文
    $.queryService.insert("tm_wms_interface_log",interface_log_map);
    response.code = "none";
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_get_warehouse_info.success");
}