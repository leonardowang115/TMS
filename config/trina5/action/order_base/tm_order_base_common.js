function logmsg(msg) {
    common.getLogger("**********tm_order_base_common.js**********").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
var Document = Java.type("logwire.web.service.document.Document")
//基础订单-退回发货通知
actions.tmObReturnToSa = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var shipping_advice_id_map = common.hashMap(); //用于记录涉及到的发货通知gid
    var bpm_shipping_advice_no_map = common.hashMap();

    var released_ob_id_list = common.arrayList();
    rows.forEach(function (row){
        if (row.status=='released'){
            //全部发放的需要判断是否有未删除明细 有的话报错
            released_ob_id_list.add(row.id)
        }
    })
    if(released_ob_id_list.size()>0){
        var not_deleted_line_count=$.queryService.select("tm_order_base_line").in("order_base_id",released_ob_id_list).ne("scp_deleted","Y").count()
        if(not_deleted_line_count>0){
            throw "存在已全部发放基础订单,不能回退"
        }
    }
    // 1、循环基础订单
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var args=[row.order_base_no]
        if((row.booking_status=='unbooking') && (row.status=='release_cancel' || row.status=='new' || row.status=='released')){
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
            //srm刪除
            if(row.ob_generate_source=="srm"){
                linesData.forEach(function(ob){
                     //更新发放状态
                    $.queryService.createUpdate("tm_srm_packing").set("grant_status", "未发放")
                          .eq("pallet_number", ob.pallet_number).eq("order_type",row.order_type).update();
                   //更新车次表发放状态
                   $.queryService.createUpdate("tm_srm_shipment").set("grant_status", "未发放")
                         .eq("shipment_no", ob.srm_shipment_no).eq("order_type", row.order_type).update();
                 });
              //删除料号明细
              $.queryService.delete('tm_order_base_item').eq("order_base_id", row.id).execute();

            }else if(row.ob_generate_source=="bpm"){
                //bpm发货通知生成的
                for (var k = 0; k < linesData.length; k++) {
                    // 4、分别回退至发货通知明细
                    var sal_item=$.queryService.select("tm_bpm_shipping_advice_line").eq("id",linesData[k].shipping_advice_line_id).findAll()[0]
                    sal_item.put("released_qty",sal_item.released_qty-linesData[k].qty)
                    sal_item.put("unreleased_qty",sal_item.unreleased_qty+linesData[k].qty)
                    logmsg("====要更新的item为"+common.toJson(sal_item))
                    $.queryService.update("tm_bpm_shipping_advice_line",sal_item,"released_qty","unreleased_qty");

                    // 5、记录发货通知gid
                    if (!bpm_shipping_advice_no_map[linesData[k].shipping_advice_no]) {
                        bpm_shipping_advice_no_map[linesData[k].shipping_advice_no] = linesData[k].shipping_advice_no;
                    }
                }
            }else{
               // 3、循环基础订单明细(非srm删除)
                for (var j = 0; j < linesData.length; j++) {
                    // 4、分别回退至发货通知明细
                    var sal_item=$.queryService.select("tm_scp_shipping_advice_line").eq("id",linesData[j].shipping_advice_line_id).findAll()[0]
                    sal_item.put("released_qty",sal_item.released_qty-linesData[j].qty)
                    sal_item.put("unreleased_qty",sal_item.unreleased_qty+linesData[j].qty)
                    sal_item.put("released_pallets",sal_item.released_pallets-linesData[j].pallets)
                    sal_item.put("unreleased_pallets",sal_item.unreleased_pallets+common.isNullOrEmpty(linesData[j].pallets)?0:linesData[j].pallets)
                    logmsg("====要更新的item为"+common.toJson(sal_item))
                    $.queryService.update("tm_scp_shipping_advice_line",sal_item,"released_qty","unreleased_qty","released_pallets","unreleased_pallets");

                    // 5、记录发货通知gid
                    if (!shipping_advice_id_map[linesData[j].shipping_advice_id]) {
                        shipping_advice_id_map[linesData[j].shipping_advice_id] = linesData[j].shipping_advice_id;
                    }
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
        if (released_sum==0 || common.isNullOrEmpty(released_sum==null?null:released_sum.toString())) {
            //发放总数为0或为空-取消发放/未发放
            $.queryService.createUpdate("tm_scp_shipping_advice").eq("id",shipping_advice_id).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("released_pallets",released_sum1).set("unreleased_pallets",unreleased_sum1).set("status","release_cancel").update();
        }else {
            //发放总数不为0或不为空-部分发放
            $.queryService.createUpdate("tm_scp_shipping_advice").eq("id",shipping_advice_id).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("released_pallets",released_sum1).set("unreleased_pallets",unreleased_sum1).set("status","partial_released").update();
        }
    }
    for (var key in bpm_shipping_advice_no_map) {
        var shipping_advice_no = bpm_shipping_advice_no_map.get(key);
        var qty_list=$.queryService.select("tm_bpm_shipping_advice_line").eq("shipping_advice_no",shipping_advice_no).findAll("released_qty","unreleased_qty","qty");
        logmsg("====查到的明细为"+common.toJson(qty_list))
        var released_sum=0
        var unreleased_sum=0
        qty_list.forEach(function (item){
            released_sum+=item.released_qty
            unreleased_sum+=item.unreleased_qty
        })
        if (released_sum==0 || common.isNullOrEmpty(released_sum==null?null:released_sum.toString())) {
            //发放总数为0或为空-取消发放/未发放
            $.queryService.createUpdate("tm_bpm_shipping_advice").eq("shipping_advice_no",shipping_advice_no).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("status","release_cancel").update();
        }else {
            //发放总数不为0或不为空-部分发放
            $.queryService.createUpdate("tm_bpm_shipping_advice").eq("shipping_advice_no",shipping_advice_no).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("status","partial_released").update();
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
        "carrier_id",null,
        "require_etd",null,
        "require_eta",null,
        "f_etd",null,
        "f_eta",null,
        "destination_port_free_date",null,
        "booking_remark",null,
        "carrier_full_name",null,
        "refer_email",null,
        "bl_type",null,
        "_TX_CODE","I"
    )
    var ob_id_list=common.arrayList()
    rows.forEach(function (row) {
        ob_id_list.add(row.id)
        row._TX_CODE="I"
    })
    var box_volume_lines=$.queryService.select("tm_box_volume_line").in("order_base_id",ob_id_list).findAll()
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

    /*response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        "name": "obIdData",
        'value': {
            rows: ob_list
        }
    })*/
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
    var f_ob_id_list = common.arrayList();
    var operate_log_list=common.arrayList()
    var fca_ob_id_list=common.arrayList()
    var ob_id_no_map=common.hashMap()
    // 0、校验
    for (var i = 0; i < rows.length; i++) {
        if (common.isNullOrEmpty(rows[i].transport_mode)) {
            throw  $.getProject().getMessageSourceAccessor().getMessage("response.tm_ob_generate_booking_submit.trans_mode_not_empty");
        }
        if (rows[i].order_type != rows[0].order_type) {
            throw  $.getProject().getMessageSourceAccessor().getMessage("response.tm_ob_generate_booking_submit.diff_order_type");
        }
        if(rows[i].inco_term && rows[i].inco_term.indexOf("F")==0){
            f_ob_id_list.add(rows[i].id)
            if(rows[i].inco_term=='FCA'){
                fca_ob_id_list.add(rows[i].id)
            }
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
        ob_id_no_map.put(rows[i].order_base_no,rows[i].id)
    }
    logmsg("====基础订单号和id为",common.toJson(ob_id_no_map))
    if (operate_log_list.length){
        $.queryService.batchInsert("ob_booking_operate_log",operate_log_list)
    }
    var insert_box_volume_list=common.arrayList()
    if(box_volume_lines.length){
        $.queryService.delete("tm_box_volume_line").in("order_base_id",ob_id_list).execute()
        box_volume_lines.forEach(function (box_volume) {
            if(common.isNullOrEmpty(box_volume.order_base_no)){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ob_generate_booking_submit.order_base_no_not_empty");
            }
            var map=common.hashMap()
            map.put("order_base_id",ob_id_no_map.get(box_volume.order_base_no))
            map.put("container_mode",box_volume.container_mode)
            map.put("container_quantity",box_volume.container_quantity)
            map.put("order_base_no",box_volume.order_base_no)
            insert_box_volume_list.add(map)
        })
        $.queryService.batchInsert("tm_box_volume_line", insert_box_volume_list);
    }
    var ob_no_ctr_map = insert_box_volume_list.stream().collect(Collectors.groupingBy(function (item) {
        return item.order_base_no
    }));
    ob_no_ctr_map.forEach(function (key, list) {
        var ctr=0;
        list.forEach(function (items){
            ctr+=parseInt(items.container_quantity)
        })
        $.queryService.createUpdate("tm_order_base").eq("order_base_no",key).set("ctr",ctr).update();
    })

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
        .set("booking_file",aux.booking_file)
        .set("bl_type",common.isNullOrEmpty(aux.bl_type)?"大船提单":aux.bl_type)
        .update();
    if(f_ob_id_list.size()>0){
        //F条款的才更新指代邮箱
        $.queryService.createUpdate("tm_order_base").in("id",f_ob_id_list).set("refer_email",aux.refer_email).update()
    }
    var fca_confirmed_event_list=common.arrayList()
    if(fca_ob_id_list.size()>0){
        //FCA直接更新为订舱确认
        $.queryService.createUpdate("tm_order_base").in("id",fca_ob_id_list).set("current_node","booking_confirmed").set("booking_status","booking_completed").update()
        fca_ob_id_list.forEach(function (fca_ob_id){
            var bl_event_map = common.hashMap();
            bl_event_map.put("bl_event_code","booking_confirmed"); //订舱确认
            bl_event_map.put("event_date",common.now());
            bl_event_map.put("data_source","manual"); //数据来源
            bl_event_map.put("order_base_id",fca_ob_id); //对应基础订单
            fca_confirmed_event_list.add(bl_event_map)
        })
    }
    //调用订舱委托同步接口(异步)
    var task001 = $.newTaskContext('carrier_booking_commission_task')
    var args001=[]
    args001[0]=$.queryService.select("tm_order_base_query").in("id",ob_id_list).findAll()
    $.task(task001, args001)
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
    //fca的订舱确认节点明细增加
    if(fca_confirmed_event_list.size()>0){
        $.queryService.batchInsert("tm_bl_event", fca_confirmed_event_list);
    }


    if(rows && (rows[0].execute_bu=='CMBU' || rows[0].execute_bu=='TBU')){
        //增加发送订舱委托邮件功能
        var contact_list=$.queryService.select("md_contact_with_carrier").eq("party__type","carrier").eq("party__id",aux.carrier_id).findAll()
        if (contact_list.size()>0) {
            common.tmDesignateServprovCreateEmailFunc($,rows,aux,contact_list);
        }else {
            throw '选择的承运商'+aux.carrier+'未维护邮箱地址'
        }
        if(rows[0].execute_bu=='CMBU'){
            // 发送发货通知反馈接口
            logmsg("====发货通知反馈前")
            var task = $.newTaskContext('shipping_advice_transport_feedback_task')
            var args=[]
            args[0]=rows
            args[1]=""
            args[2]="booking_commission"
            args[3]=""
            args[4]=common.now()
            $.task(task, args)
            logmsg("====发货通知反馈后")
        }
    }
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
    var released_ob_id_list = common.arrayList();
    var ob_id_list = common.arrayList();
    rows.forEach(function (row){
        if (row.status=='released'){
            //全部发放的需要判断是否有未删除明细 有的话报错
            released_ob_id_list.add(row.id)
        }
        ob_id_list.add(row.id)
    })
    if(released_ob_id_list.size()>0){
        var not_deleted_line_count=$.queryService.select("tm_order_base_line").in("order_base_id",released_ob_id_list).ne("scp_deleted","Y").count()
        if(not_deleted_line_count>0){
            throw "存在已全部发放基础订单,不能取消订舱"
        }
    }
    //调用取消订舱委托接口到承运商
    var task001 = $.newTaskContext('carrier_booking_commission_task')
    var args001=[]
    args001[0]=$.queryService.select("tm_order_base_query").in("id",ob_id_list).findAll()
    $.task(task001, args001)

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
        .set("push_carrier","0") //推送标识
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
        if (!map_by_serv[rows[i].carrier_id]) {
            var list1 = common.arrayList();
            list1.add(rows[i])
            map_by_serv[rows[i].carrier_id] = list1;
        }else {
            map_by_serv[rows[i].carrier_id].add(rows[i])
        }
    }
    // 1.2、分别发送取消邮件
    for (var key in map_by_serv) {
        var map = common.hashMap();
        map_by_serv.get(key)[0].require_etd = common.isNullOrEmpty(map_by_serv.get(key)[0].require_etd) ? map_by_serv.get(key)[0].require_etd : common.getDateStr(map_by_serv.get(key)[0].require_etd);
        map_by_serv.get(key)[0].require_eta = common.isNullOrEmpty(map_by_serv.get(key)[0].require_eta) ? map_by_serv.get(key)[0].require_eta : common.getDateStr(map_by_serv.get(key)[0].require_eta);
        map.put("carrier_id",map_by_serv.get(key)[0].carrier_id);
        map.put("carrier",map_by_serv.get(key)[0].carrier);
        map.put("require_etd",map_by_serv.get(key)[0].require_etd);
        map.put("require_eta",map_by_serv.get(key)[0].require_eta);
        map.put("destination_port_free_date",map_by_serv.get(key)[0].destination_port_free_date);
        map.put("booking_remark",map_by_serv.get(key)[0].booking_remark);
        var cancel_reason = aux.cancel_reason;
        var contact_cancel_list=$.queryService.select("md_contact_with_carrier").eq("party__type","carrier").eq("party__id",map_by_serv.get(key)[0].carrier_id).findAll()
        common.tmDesignateServprovCancelEmailFunc($,map_by_serv.get(key),map,cancel_reason,contact_cancel_list);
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
        "destination_port_free_date",null,
        "f_eta",null,
        "f_etd",null,
        "f_atd",null,
        "shipowner",null,
        "require_etd",null,
        "require_eta",null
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
        if (common.isNullOrEmpty(changeShippingDatePanel.bl_no) || common.isNullOrEmpty(changeShippingDatePanel.booking_no)){
            throw "提单号和托书号/订舱号不能为空"
        }
    }

    //构造更新语句
    var update_map = common.hashMap();
    update_map.put("m_vsl_voy",changeShippingDatePanel.m_vsl_voy); //船名船次
    if(!common.isNullOrEmpty(changeShippingDatePanel.m_vsl_voy) && changeShippingDatePanel.m_vsl_voy.indexOf("/")<=0){
        //船名船次不包含/
        throw '填写的船名船次'+changeShippingDatePanel.m_vsl_voy+"不符合规则,必须包含/"
    }
    update_map.put("f_vsl_voy",changeShippingDatePanel.f_vsl_voy); //驳船船名船次
    update_map.put("bl_no",changeShippingDatePanel.bl_no); //提单号
    update_map.put("booking_no",changeShippingDatePanel.booking_no); //托书号/订舱号
    update_map.put("hbl",changeShippingDatePanel.hbl); //HBL
    update_map.put("ams_no",changeShippingDatePanel.ams_no); //AMS_NO
    update_map.put("entry_ship_no",changeShippingDatePanel.entry_ship_no); //进仓编号
    update_map.put("early_pickup_date",changeShippingDatePanel.early_pickup_date); //预计提货时间
    update_map.put("etd",changeShippingDatePanel.etd); //预计开船时间
    update_map.put("actual_sail_time",changeShippingDatePanel.actual_sail_time); //实际开船时间
    update_map.put("eta",changeShippingDatePanel.eta); //预计到港时间
    update_map.put("epo",changeShippingDatePanel.epo); //预计开港时间
    update_map.put("epc",changeShippingDatePanel.epc); //预计截港时间
    update_map.put("destination_port_free_date2",changeShippingDatePanel.destination_port_free_date2); //目的港免堆期
    update_map.put("destination_port_free_date",changeShippingDatePanel.destination_port_free_date);//目的港免箱期
    update_map.put("require_etd",changeShippingDatePanel.require_etd);//原始ETD
    update_map.put("require_eta",changeShippingDatePanel.require_eta);//原始ETA
    update_map.put("f_etd",changeShippingDatePanel.f_etd); //驳船预计开船时间
    update_map.put("f_eta",changeShippingDatePanel.f_eta); //驳船预计到港时间
    update_map.put("f_atd",changeShippingDatePanel.f_atd); //驳船实际开船时间
    update_map.put("shipowner",changeShippingDatePanel.shipowner); //船公司



    //23-03-15 gaoyang 增加校验-订舱提单号不能重复
    if (!common.isNullOrEmpty(changeShippingDatePanel.booking_no)) {
        var check_booking_no_list=$.queryService.select("tm_order_base").eq("booking_no",changeShippingDatePanel.booking_no).ne("id",rows[0].id).findAll("id")
        if (check_booking_no_list.size() > 0) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.booking_no_exist", [changeShippingDatePanel.booking_no], "默认内容");
        }
    }
    if (!common.isNullOrEmpty(changeShippingDatePanel.bl_no)) {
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
            if (!common.isNullOrEmpty(update_map[key])) {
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
        shipping_date_log_map.put("hbl",changeShippingDatePanel.hbl); //HBL
        shipping_date_log_map.put("ams_no",changeShippingDatePanel.ams_no); //AMS_NO
        shipping_date_log_map.put("entry_ship_no",changeShippingDatePanel.entry_ship_no); //进仓编号
        shipping_date_log_map.put("early_pickup_date",changeShippingDatePanel.early_pickup_date);
        shipping_date_log_map.put("etd",changeShippingDatePanel.etd);
        shipping_date_log_map.put("atd",changeShippingDatePanel.actual_sail_time);
        shipping_date_log_map.put("eta",changeShippingDatePanel.eta);
        shipping_date_log_map.put("epo",changeShippingDatePanel.epo);
        shipping_date_log_map.put("epc",changeShippingDatePanel.epc);
        shipping_date_log_map.put("destination_port_free_date2",changeShippingDatePanel.destination_port_free_date2);
        shipping_date_log_map.put("destination_port_free_date",changeShippingDatePanel.destination_port_free_date);
        shipping_date_log_map.put("f_etd",changeShippingDatePanel.f_etd);
        shipping_date_log_map.put("f_eta",changeShippingDatePanel.f_eta);
        shipping_date_log_map.put("f_atd",changeShippingDatePanel.f_atd);
        shipping_date_log_map.put("order_base_id",ol.id);
        shipping_date_log_map.put("data_source","manual");
        shipping_date_log_map.put("shipowner",changeShippingDatePanel.shipowner);
        var email_change_message=''
        new_list.forEach(function (nl) {
            if (nl.whether_subscribed=='1' && ol.order_base_no==nl.order_base_no && ol.bl_no != nl.bl_no){
                logmsg("===进来更新了"+nl.order_base_no)
                $.queryService.createUpdate("tm_order_base").eq("order_base_no",nl.order_base_no).set("whether_subscribed","0").set("subscription_date",null).set("query_id",null).update()
                re_push_list.add(nl.id)
            }
            logmsg("=====推送标识为"+nl.push_cms)
            logmsg("=====老的订舱号为为"+ol.booking_no)
            logmsg("=====新的订舱号为"+nl.booking_no)
            logmsg("=====老的id为"+ol.id)
            logmsg("=====新的id为"+nl.id)
            /*if((nl.push_cms=="1" || nl.push_cms=="4") && ol.booking_no != nl.booking_no && ol.order_base_no==nl.order_base_no){
                //如果已推送cms并且更新的订舱号,更新推送标识为0
                logmsg("=====更新了订舱号")
                $.queryService.createUpdate("tm_order_base").eq("order_base_no",nl.order_base_no).set("push_cms","0").set("feedback_status",null).update()
            }*/
            //判断哪些字段修改,更新对应的是否更新字段的值以及拼接邮件中的更新信息
            if (ol.order_base_no==nl.order_base_no){
                //同一单,开始判断
                var map=common.hashMap(
                    "m_vsl_voy","船名船次",
                    "f_vsl_voy","驳船船名船次",
                    "bl_no","提单号",
                    "booking_no","托书号/订舱号",
                    "hbl","HBL",
                    "ams_no","AMS",
                    "entry_ship_no","进仓编号",
                    "early_pickup_date","预计提货时间",
                    "etd","预计开船时间",
                    "actual_sail_time","实际开船时间",
                    "eta","预计到港时间",
                    "epo","预计开港时间",
                    "epc","预计截港时间",
                    "f_etd","驳船预计开船时间",
                    "f_eta","驳船预计到港时间",
                    "f_atd","驳船实际开船时间",
                    "shipowner","船公司"
                )
                email_change_message=common.schedule_compare_change($,ol,nl,map,shipping_date_log_map)
                $.queryService.createUpdate("tm_order_base").eq("id",nl.id).set("change_message",email_change_message).update()

                logmsg("===========更新记录为"+email_change_message)
                logmsg("===========更新map为"+common.toJson(update_map))
            }
        })
        shipping_date_log_map.put("change_message",email_change_message);
        if(!common.isNullOrEmpty(email_change_message)){
            shipping_date_log_list.add(shipping_date_log_map)
        }
    })
    //调用发布订阅公共方法
    if (re_push_list.length){
        try {
            var new_obs=$.queryService.select("tm_order_base_query").in("id",re_push_list).findAll()
            common.tmElaneOceanSubscribeCommon($,new_obs)
        } catch (e) {
            logmsg("============批量更新修改重新发起订阅报错"+e)
        }
    }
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
            or_update_map.put("hbl",changeShippingDatePanel.hbl);
            or_update_map.put("ams_no",changeShippingDatePanel.ams_no);
            or_update_map.put("entry_ship_no",changeShippingDatePanel.entry_ship_no);
            or_update_map.put("early_pickup_date",changeShippingDatePanel.early_pickup_date);
            or_update_map.put("m_etd",changeShippingDatePanel.etd); //预计开船时间
            or_update_map.put("m_eta",changeShippingDatePanel.eta); //预计到港时间
            or_update_map.put("f_eta",changeShippingDatePanel.f_eta);
            or_update_map.put("f_etd",changeShippingDatePanel.f_etd);
            or_update_map.put("first_etd",changeShippingDatePanel.require_etd);
            or_update_map.put("first_eta",changeShippingDatePanel.require_eta);
            or_update_map.put("shipowner",changeShippingDatePanel.shipowner); //船公司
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
            or_update_map.put("hbl",changeShippingDatePanel.hbl);
            or_update_map.put("ams_no",changeShippingDatePanel.ams_no);
            or_update_map.put("entry_ship_no",changeShippingDatePanel.entry_ship_no);
            or_update_map.put("local_etd",changeShippingDatePanel.early_pickup_date);
            or_update_map.put("m_etd",changeShippingDatePanel.etd); //预计开船时间
            or_update_map.put("m_eta",changeShippingDatePanel.eta); //预计到港时间
            or_update_map.put("f_eta",changeShippingDatePanel.f_eta);
            or_update_map.put("f_etd",changeShippingDatePanel.f_etd);
            or_update_map.put("first_etd",changeShippingDatePanel.require_etd);
            or_update_map.put("first_eta",changeShippingDatePanel.require_eta);
            or_update_map.put("shipowner",changeShippingDatePanel.shipowner); //船公司
            var update = $.queryService.createUpdate("tm_shipment").eq("id",ship.id)
            for (var key in or_update_map) {
                if (rows.length==1){
                    update.set(key,or_update_map[key]);
                    if(key=='m_etd' || key=='m_eta'){
                        var sp_list=common.arrayList()
                        sp_list.add(ship.id)
                        common.update_in_or_param($,sp_list,key,or_update_map[key])
                    }
                }else{
                    if (!common.isNullOrEmpty(or_update_map[key])){
                        update.set(key,or_update_map[key]);
                        if(key=='m_etd' || key=='m_eta'){
                            var sp_list=common.arrayList()
                            sp_list.add(ship.id)
                            common.update_in_or_param($,sp_list,key,or_update_map[key])
                        }
                    }

                }
            }
            update.update();
        })
    }

    var settlement_list=$.queryService.select("tm_settlement").in("order_base_id",ob_id_list).findAll("id","settlement_stage","shipment_no")
    logmsg("====查到的结算单位"+common.toJson(settlement_list))
    if (settlement_list.length>0){
        //更新结算单
        settlement_list.forEach(function (ship) {
            /*if(ship.settlement_stage!='TRINA.SER_AUDIT'){
                throw ship.shipment_no+"结算单已审核,不能修改"
            }*/
            var or_update_map = common.hashMap();
            or_update_map.put("m_vsl_voy",changeShippingDatePanel.m_vsl_voy);
            or_update_map.put("f_vsl_voy",changeShippingDatePanel.f_vsl_voy);
            or_update_map.put("bl_no",changeShippingDatePanel.bl_no);
            or_update_map.put("booking_no",changeShippingDatePanel.booking_no);
            or_update_map.put("hbl",changeShippingDatePanel.hbl);
            or_update_map.put("ams_no",changeShippingDatePanel.ams_no);
            or_update_map.put("entry_ship_no",changeShippingDatePanel.entry_ship_no);
            or_update_map.put("local_etd",changeShippingDatePanel.early_pickup_date);
            or_update_map.put("m_etd",changeShippingDatePanel.etd); //预计开船时间
            or_update_map.put("m_eta",changeShippingDatePanel.eta); //预计到港时间
            or_update_map.put("f_eta",changeShippingDatePanel.f_eta);
            or_update_map.put("f_etd",changeShippingDatePanel.f_etd);
            or_update_map.put("shipowner",changeShippingDatePanel.shipowner); //船公司
            var update = $.queryService.createUpdate("tm_settlement").eq("id",ship.id)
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
    common.tmOverseaEtaChangeEmailSend($,null,ob_id_list,null);

    //重新触发报关同步接口
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    new_list=$.queryService.select("tm_order_base_query").in("id",ob_id_list).findAll()
    new_list.forEach(function (row) {
        var list=common.arrayList()
        //校验必填项
        var necessary=common.tm_check_customs_declaration_info($,row)

        var flag=true
        if (!common.isNullOrEmpty(necessary)){
            flag=false
        }
        //校验是否有运单并且生成费用
        //var shipment_list=$.queryService.select("tm_shipment").eq("order_base_no",row.order_base_no).findAll();
        var sql="select id from tri_tm_shipment where order_base_no='"+row.order_base_no+"'";
        var shipment_list=$.getQueryService().getJdbcTemplate().queryForList(sql)
        if(shipment_list.length<=0){
            flag=false
        }
        list.add(row)
        try {
            if (flag){
                //调用报关信息同步接口
                var ob_lines=$.queryService.select("tm_order_base_line_query").eq("order_base_id",row.id).findAll()
                var result=adapterProtocolService.outputs(null, "blInformationSync", ob_lines);
                /*//判断message
                var err_message=JSON.parse(result).ErrorMessage
                var split_list=err_message.replaceAll("\\s*","").split(";")
                logmsg("====返回的数量为"+split_list.length)
                var success_gd_no_list=common.arrayList()
                for (var i = 0; i < split_list.length; i++) {
                    if(!common.isNullOrEmpty(split_list[i])){
                        split_list[i]=split_list[i].replaceAll("\\s*","")
                        if(split_list[i].indexOf("成功")>=0){
                            success_gd_no_list.add(split_list[i].substring(0,split_list[i].indexOf(":")))
                        }
                    }
                }
                logmsg("====成功的关单号为"+success_gd_no_list)
                if(success_gd_no_list.size()>0 && row.change_message!=null && row.change_message.indexOf("订舱号")>=0){
                    //修改了订舱号
                    common.tmSendEmailToGuAndWorkGroup($,list,success_gd_no_list,'修改船期',row.change_message)
                }*/

            }
        } catch (e) {
            logmsg("====修改船期报关接口报错为"+e)
        }
    })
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
        if(!common.isNullOrEmpty(data[list[i]]) && !common.isNullOrEmpty(data[list[i+1]])){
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
                }else if(key=="m_etd"){
                    shipping_date_log_map.put("is_etd_update","1")
                }else if(key=="m_eta"){
                    shipping_date_log_map.put("is_eta_update","1")
                }else{
                    var key1="is_"+key+"_update"
                    shipping_date_log_map.put(key1,"1")
                }
                //给更新标识复制
                if (key=="early_pickup_date" || key=='etd' || key=='actual_sail_time' || key=='eta' || key=='f_etd' || key=='f_eta' || key=='f_atd'|| key=="epc" || key=="epo" || key=='m_eta' || key=="m_etd"){
                    email_change_message+=value+"由"+(common.isNullOrEmpty(ol[key])?"空":common.formatDateTime(ol[key], "yyyy-MM-dd"))+"更新为"+(common.isNullOrEmpty(nl[key])?"空":common.formatDateTime(nl[key], "yyyy-MM-dd"))+";"
                }else{
                    email_change_message+=value+"由"+(common.isNullOrEmpty(ol[key])?"空":ol[key])+"更新为"+nl[key]+";"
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
        map.put("sub_pi",null);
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
        map.put("business_type",null);
        map.put("region",null);
        map.put("bl_type",null);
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
        common.ob_check_oversea_param($,obBatchUpdatePanel,rows[0].execute_bu)
    }
    var update_map = common.hashMap();
    var ob_id_list = common.arrayList();
    //校验勾选数据是否为一条
    if (scpListIsNullOrEmpty(rows)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.select_ob")
    }else if (rows.size() == 1) {
        update_map.put("opi_number",obBatchUpdatePanel.opi_number); //OPI NO.
        update_map.put("booking_no",obBatchUpdatePanel.booking_no); //订舱号
        update_map.put("bl_no",obBatchUpdatePanel.bl_no); //提单号
        //增加校验-订舱提单号不能重复
        if (!common.isNullOrEmpty(obBatchUpdatePanel.booking_no)) {
            var check_booking_no_list=$.queryService.select("tm_order_base").eq("booking_no",obBatchUpdatePanel.booking_no).ne("id",rows[0].id).findAll("id")
            if (check_booking_no_list.size() > 0) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.booking_no_exist", [obBatchUpdatePanel.booking_no], "默认内容");
            }
        }
        if (!common.isNullOrEmpty(obBatchUpdatePanel.bl_no)) {
            var check_bl_no_list=$.queryService.select("tm_order_base").eq("bl_no",obBatchUpdatePanel.bl_no).ne("id",rows[0].id).findAll("id")
            if (check_bl_no_list.size() > 0) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.bl_no_exist", [obBatchUpdatePanel.bl_no], "默认内容");
            }
        }
    }
    for (var i = 0; i < rows.length; i++) {
        ob_id_list.add(rows[i].id);
        if (rows[i].inco_term!="DDP" && rows[i].inco_term!="DAP" && (rows[i].order_type=='国际料件' || rows[i].order_type=='国际组件') && !common.isNullOrEmpty(obBatchUpdatePanel.port_of_dest_location_id)){
            //表示可以更新基础订单明细的目的地
            $.queryService.createUpdate("tm_order_base_line").eq("order_base_id",rows[i].id).set("dest_location_id",obBatchUpdatePanel.port_of_dest_location_id).ne("scp_deleted","Y").update()
        }
        if (rows[i].inco_term.indexOf("F")==0 && !common.isNullOrEmpty(obBatchUpdatePanel.port_of_source_location_id)){
            //表示可以更新基础订单明细的目的地
            $.queryService.createUpdate("tm_order_base_line").eq("order_base_id",rows[i].id).set("dest_location_id",obBatchUpdatePanel.port_of_source_location_id).ne("scp_deleted","Y").update()
        }
        //20230519 lwl 更新贸易条款更新到明细上的贸易条款
        if(!common.isNullOrEmpty(obBatchUpdatePanel.inco_term)){
            $.queryService.createUpdate("tm_order_base_line").eq("order_base_id",rows[i].id).set("inco_term",obBatchUpdatePanel.inco_term).ne("scp_deleted","Y").update()
        }
    }
    if(obBatchUpdatePanel.multimodal_transport=='barge' && common.isNullOrEmpty(obBatchUpdatePanel.transit_port_name)){
        throw '多式联运为驳船时,中转港必填'
    }
    // FOB校验起运港不能有值
    logmsg("=====起运港的name为"+obBatchUpdatePanel.port_of_source_location_name)
    /*if (obBatchUpdatePanel.inco_term == 'FOB' && !common.isNullOrEmpty(obBatchUpdatePanel.port_of_source_location_name)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.fob_no_port_of_source");
    }
    if (obBatchUpdatePanel.inco_term == 'FCA' && !common.isNullOrEmpty(obBatchUpdatePanel.port_of_source_location_name)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.fca_no_port_of_source");
    }
    if (obBatchUpdatePanel.inco_term== 'FCA' && !common.isNullOrEmpty(obBatchUpdatePanel.port_of_dest_location_name)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.fca_no_port_of_dest");
    }
    if (obBatchUpdatePanel.inco_term== 'FAS' && !common.isNullOrEmpty(obBatchUpdatePanel.port_of_source_location_name)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.fas_no_port_of_source");
    }*/


    //构造更新语句
    update_map.put("cost_center",obBatchUpdatePanel.cost_center); //成本中心
    update_map.put("sub_pi",obBatchUpdatePanel.sub_pi); //sub-pi
    update_map.put("inco_term",obBatchUpdatePanel.inco_term); //贸易条款
    update_map.put("sales_area",obBatchUpdatePanel.sales_area); //销售区域
    update_map.put("region",obBatchUpdatePanel.region); //实际发货区域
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
    // update_map.put("equipment_group",obBatchUpdatePanel.equipment_group); //车厢车型
    // update_map.put("equipment_id",obBatchUpdatePanel.equipment_id); //
    update_map.put("quotation_form",obBatchUpdatePanel.quotation_form); //报价方式
    update_map.put("business_type",obBatchUpdatePanel.business_type); //业务类型
    update_map.put("multimodal_transport",obBatchUpdatePanel.multimodal_transport); //MODE(多式联运)
    update_map.put("f_vsl_voy",obBatchUpdatePanel.f_vsl_voy); //F VSL/VOY
    update_map.put("m_vsl_voy",obBatchUpdatePanel.m_vsl_voy); //M VSL/VOY
    update_map.put("m_pol",obBatchUpdatePanel.m_pol); //M POL
    update_map.put("is_miscellaneous_transport",obBatchUpdatePanel.is_miscellaneous_transport); //是否杂项
    update_map.put("early_pickup_date",obBatchUpdatePanel.early_pickup_date); //预计提货时间
    update_map.put("transit_port_name",obBatchUpdatePanel.transit_port_name); //中转港
    update_map.put("transit_port_id",obBatchUpdatePanel.transit_port_id); //中转港
    update_map.put("bl_type",obBatchUpdatePanel.bl_type); //中转港
    update_map.put("hbl",obBatchUpdatePanel.hbl); //HBL
    update_map.put("ams_no",obBatchUpdatePanel.ams_no); //AMS
    update_map.put("entry_ship_no",obBatchUpdatePanel.entry_ship_no); //进仓编号
    if(rows[0].execute_bu=='TBU'){
        update_map.put("new_ac_set",obBatchUpdatePanel.new_ac_set); //账套
        $.queryService.createUpdate("tm_order_base_line").in("order_base_id",ob_id_list).set("ac_set",obBatchUpdatePanel.new_ac_set).update()
    }
    if(!common.isNullOrEmpty(obBatchUpdatePanel.bl_type) && obBatchUpdatePanel.bl_type!='大船提单' && obBatchUpdatePanel.bl_type!='驳船提单'){
        throw '提单类型填写错误,请检查'
    }
    var update = $.queryService.createUpdate("tm_order_base").in("id",ob_id_list);
    var old_list=$.queryService.select("tm_order_base").in("id",ob_id_list).findAll()
    for (var key in update_map) {
        if (ob_id_list.size() > 1) {
            if (!common.isNullOrEmpty(update_map[key])) {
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
            if((nl.push_cms=="1" || nl.push_cms=="4") && ol.port_of_dest_location_name != nl.port_of_dest_location_name){
                //更新目的港需要重新调用接口发送邮件
                var task = $.newTaskContext('scp_change_port_of_dest_location_task')
                var args=[]
                args[0]=nl.id
                args[1]="目的港由"+ol.port_of_dest_location_name+"更新为"+nl.port_of_dest_location_name+";"
                $.task(task, args)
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
common.ob_check_inland_param=function($,aux,execute_bu){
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
common.ob_check_oversea_param=function($,aux,execute_bu){
    /*var attribute_map=common.hashMap(
        // "quotation_form",$.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.quotation_form"),
        "equipment_group",$.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.equipment_group"))
    attribute_map.forEach(function (key,value) {
        if (common.isNullOrEmpty(aux[key])){
            throw value+$.getProject().getMessageSourceAccessor().getMessage("response.tmObBatchUpdatePanelSubmit.not_empty")
        }
    })*/
    if(execute_bu=='TBU'){
        if(common.isNullOrEmpty(aux.new_ac_set)){
            throw '账套必填'
        }else{
            var count=$.queryService.select("md_clearing_company_query").eq("code",aux.new_ac_set).count()
            if(count<=0){
                throw '填写的账套'+aux.new_ac_set+'不存在,请检查'
            }
        }
    }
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
    var rows = request.body.aux.rows;
    var aux = request.body.aux.uploadBillPanel;
    logmsg("====aux为"+common.toJson(aux))
    var row=rows[0]
    if(row.inco_term!='FOB'){
        common.checkFileCorrection($,aux.image_group)
    }
    var origin_bl_no=row.bl_no
    row.put("image_group",aux.image_group)
    row.put("on_board_time",aux.on_board_time)
    row.put("file_upload_time",common.now())
    row.put("file_upload_user",$.userName)
    row.put("loading_upload_status","1")
    row.put("bl_no",common.isNullOrEmpty(aux.bl_no)?row.bl_no:aux.bl_no)

    if (!common.isNullOrEmpty(aux.bl_no)) {
        var check_bl_no_list=$.queryService.select("tm_order_base").eq("bl_no",aux.bl_no).ne("id",rows[0].id).findAll("id")
        if (check_bl_no_list.size() > 0) {
            throw "填写的提单号"+aux.bl_no+"已存在于其他基础订单"
        }
    }
    if(row.inco_term=='FOB' && common.isNullOrEmpty(aux.image_group)){
        row.put("loading_upload_status","0")
    }
    $.queryService.update("tm_order_base",row,"image_group","on_board_time","file_upload_time","file_upload_user","loading_upload_status","bl_no");
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    //提单上传完成之后调用cms提单回传接口
    if(row.execute_bu=='CMBU' && row.push_cms!='0' && !common.isNullOrEmpty(aux.bl_no) && origin_bl_no!=row.bl_no){
        //更改了提单号需要重新调用接口
        var shipping_date_log_map=common.hashMap()
        shipping_date_log_map.put("bl_no",aux.bl_no)
        shipping_date_log_map.put("is_bl_no_update","1")
        shipping_date_log_map.put("change_message","提单号由"+origin_bl_no+"更新为"+aux.bl_no+";")
        shipping_date_log_map.put("m_vsl_voy",row.m_vsl_voy)
        shipping_date_log_map.put("f_vsl_voy",row.f_vsl_voy);
        shipping_date_log_map.put("booking_no",row.booking_no);
        shipping_date_log_map.put("hbl",row.hbl);
        shipping_date_log_map.put("ams_no",row.ams_no);
        shipping_date_log_map.put("entry_ship_no",row.entry_ship_no);
        shipping_date_log_map.put("early_pickup_date",row.early_pickup_date);
        shipping_date_log_map.put("etd",row.etd);
        shipping_date_log_map.put("atd",row.actual_sail_time);
        shipping_date_log_map.put("eta",row.eta);
        shipping_date_log_map.put("epo",row.epo);
        shipping_date_log_map.put("epc",row.epc);
        shipping_date_log_map.put("destination_port_free_date2",row.destination_port_free_date2);
        shipping_date_log_map.put("f_etd",row.f_etd);
        shipping_date_log_map.put("f_eta",row.f_eta);
        shipping_date_log_map.put("f_atd",row.f_atd);
        shipping_date_log_map.put("order_base_id",row.id);
        shipping_date_log_map.put("data_source","manual");
        shipping_date_log_map.put("shipowner",row.shipowner);
        $.queryService.insert("tm_shipping_date_log", shipping_date_log_map)
        $.queryService.createUpdate("tm_order_release").eq("order_base_id",row.id).set("bl_no",aux.bl_no).update()
        $.queryService.createUpdate("tm_shipment").eq("order_base_id",row.id).set("bl_no",aux.bl_no).update()
        $.queryService.createUpdate("tm_settlement").eq("order_base_id",row.id).set("bl_no",aux.bl_no).update()
        //调用报关接口
        var list=common.arrayList()
        //校验必填项
        var necessary=common.tm_check_customs_declaration_info($,row)
        var flag=true
        if (!common.isNullOrEmpty(necessary)){
            flag=false
        }
        //校验是否有运单并且生成费用
        var sql="select id from tri_tm_shipment where order_base_no='"+row.order_base_no+"'";
        var shipment_list=$.getQueryService().getJdbcTemplate().queryForList(sql)
        if(shipment_list.length<=0){
            flag=false
        }
        list.add(row)
        try {
            if (flag){
                //调用报关信息同步接口
                var ob_lines=$.queryService.select("tm_order_base_line_query").eq("order_base_id",row.id).findAll()
                adapterProtocolService.outputs(null, "blInformationSync", ob_lines);
            }
        } catch (e) {
            logmsg("====提单文件上传报关接口报错为"+e)
        }
    }
    var list=common.arrayList()
    if ((!(common.isNullOrEmpty(row.bl_no)||common.isNullOrEmpty(row.booking_no))) && row.order_type.indexOf("国际")>=0  && !common.isNullOrEmpty(aux.image_group)){
        list.add(row)
        try {
            //调用提单信息回传接口
            adapterProtocolService.outputs(null, "blInformationReturn", list);
        } catch (e) {

        }
    }
    //国际支架：提单文件上传,查询提单下的对应的所有运单,对其运单的查找出库单,进行发放wms签收数据。如果没有出库单,上传报错。
    logger.info("row.order_type=="+row.order_type+"==execute_bu=="+row.execute_bu)
    if(row.order_type.indexOf("国际")>=0 && row.execute_bu=="TBU" && !common.isNullOrEmpty(aux.image_group)){
        var sendList =common.arrayList();
       //根据提单号查询拖车段运单信息
       var shipments=$.queryService.select("tm_shipment").in("bl_no",row.bl_no).eq("shipment_type","2").findAll()
       shipments.forEach(function (st) {
        //查询出库单信息
        var podList=$.queryService.select("tm_tbu_order_pod_query").eq("shipment_no",st.shipment_no).findAll()
         if(podList.size()==0){
             throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_upload_loading_bill.pod_empty")
         }
         //循环获参数
         for(var i=0; i<podList.size(); i++) {
            var pd= podList[i]
            logger.info("aux.image_group====="+aux.image_group)
             var auxMap =common.hashMap();
                auxMap.time=$.now();
                auxMap.sign_status="正常签收";//签收状态
                auxMap.files=aux.image_group;//文件
                auxMap.sign_qty= pd.pod_count;//签收等于回单数量
               //判断数量相等，且
               if(pd.sign_qty==pd.pod_count && pd.push_wms_flag=="1") {
                   continue;
               }
              //调用公共签收方法
            var retuenMap = common.tub_pod_common_signs($, pd, auxMap);
             //发送wms签收数据
            if(retuenMap.data_source!='input'){
                sendList.add(retuenMap)
            }
         }

       });
        //===发送签收数据====
        try{
            if(sendList.size()>0){
               common.sign_result_to_wms($, sendList, "I", "整单签收", common.arrayList());
            }
        }catch(e){
                logger.info("整单签收错误信息："+e)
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
    if (common.isNullOrEmpty(aux.bl_event_code)) {
        //throw '请选择事件类型';
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_ob_update_progress.select_event_type");
    }else if (aux.bl_event_code == 'booking_confirmed') { //订舱确认
        // 校验是否填写字段
        tm_bl_event_check_for_layout($,aux,aux.bl_event_code,rows)
        if(aux.execute_bu=='TBU'){
            common.build_packing_list_to_pms_interface ($,rows);
        }
        update_map.put("m_vsl_voy",aux.m_vsl_voy); //船名船次
        if(!common.isNullOrEmpty(aux.m_vsl_voy) && aux.m_vsl_voy.indexOf("/")<=0){
            //船名船次不包含/
            throw '填写的船名船次'+aux.m_vsl_voy+"不符合规则,必须包含/"

        }
        update_map.put("f_vsl_voy",aux.f_vsl_voy); //驳船船名船次
        update_map.put("booking_no",aux.booking_no); //托书号/订舱号
        update_map.put("bl_no",aux.bl_no); //提单号
        update_map.put("hbl",aux.hbl); //hbl
        update_map.put("ams_no",aux.ams_no); //AMS
        update_map.put("entry_ship_no",aux.entry_ship_no); //进仓编号
        update_map.put("etd",aux.etd); //预计开船时间
        update_map.put("eta",aux.eta); //预计到港时间
        update_map.put("require_eta",aux.eta); //初始eta
        update_map.put("require_etd",aux.etd); //初始etd
        update_map.put("epo",aux.epo); //预计开港时间
        update_map.put("epc",aux.epc); //预计截港时间
        update_map.put("f_etd",aux.f_etd); //驳船预计开船时间
        update_map.put("f_eta",aux.f_eta); //驳船预计到港时间
        update_map.put("booking_status","booking_completed"); //基础订单-订舱状态-订舱完成
        update_map.put("current_node",aux.bl_event_code); //基础订单-当前节点-订舱确认
        update_map.put("shipowner",aux.shipowner); //船公司
        update_map.put("shipowner_id",aux.shipowner_id); //船公司
        update_map.put("multimodal_transport",aux.multimodal_transport); //多式联运
        if(!common.isNullOrEmpty(aux.free_days)){
            update_map.put("free_days",aux.free_days); //目的港免用--TBU支架
        }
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
        if (!common.isNullOrEmpty(aux.booking_no)) {
            var check_booking_no_list=$.queryService.select("tm_order_base").eq("booking_no",aux.booking_no).ne("id",rows[0].id).findAll("id")
            if (check_booking_no_list.size() > 0) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tmChangeShippingDatePanelSubmit.booking_no_exist", [aux.booking_no], "默认内容");
            }
        }
        if (!common.isNullOrEmpty(aux.bl_no)) {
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
        // 发送发货通知反馈接口
        if (aux.bl_event_code == "customs_clearance") {
            // 清关完成取清关完成时间
            if(rows && rows[0].execute_bu=='CMBU'){
                var task = $.newTaskContext('shipping_advice_transport_feedback_task')
                var args=[]
                args[0]=rows
                args[1]=""
                args[2]=aux.bl_event_code
                args[3]=""
                args[4]=aux.actual_clearance_time
                $.task(task, args)
            }
        }else {
            if(rows && rows[0].execute_bu=='CMBU'){
                var task = $.newTaskContext('shipping_advice_transport_feedback_task')
                var args=[]
                args[0]=rows
                args[1]=""
                args[2]=aux.bl_event_code
                args[3]=""
                args[4]=common.now()
                $.task(task, args)
            }
        }

    }
    return ""

}
/*基础订单-运单-节点更新-页面参数校验*/
function tm_bl_event_check_for_layout($,aux,code,rows) {
    if (code == 'booking_confirmed') {  //订舱确认
        if (common.isNullOrEmpty(aux.event_date)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.event_data_not_empty");
        }else if(common.isNullOrEmpty(aux.multimodal_transport)){
            throw '多式联运不能为空';
        }else if(common.isNullOrEmpty(aux.shipowner)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.shipowner_not_empty");
        }else if(common.isNullOrEmpty(aux.m_vsl_voy)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.m_vsl_voy_not_empty");

        }else if(common.isNullOrEmpty(aux.bl_no)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.bl_no_not_empty");

        }else if(common.isNullOrEmpty(aux.booking_no)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.booking_no_not_empty");

        }else if(common.isNullOrEmpty(aux.etd)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.etd_not_empty");

        }
        //船公司基础数据校验
        var shipowner_count=list=$.queryService.select("md_shipowner_query").eq("name",aux.shipowner).count()
        if(shipowner_count<=0){
            throw '填写的船公司'+aux.shipowner+"不正确,请检查"
        }
        if(rows.size()>0 && rows.get(0).execute_bu=='CMBU'){
            rows.forEach(function (row){
                if(row.inco_term!='FCA' && row.inco_term!='FOB' && row.inco_term!='FAS'){
                    if(common.isNullOrEmpty(aux.port_of_dest_location_name)){
                        throw '目的港不能为空';
                    }
                }
                if(row.port_of_dest_location_name!=aux.port_of_dest_location_name){
                    throw '填写目的港'+aux.port_of_dest_location_name+'与基础订单目的港'+row.port_of_dest_location_name+'不一致,请联系对接的天合物流确认目的港'
                }
            })
        }
        //新增判断，支架不需要免免堆期
        if(rows.size()>0 && rows.get(0).execute_bu=='TBU'){
            if(common.isNullOrEmpty(aux.free_days)){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.free_days_not_empty");
            }
        }else{
            if(common.isNullOrEmpty(aux.destination_port_free_date)){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.destination_port_free_date_not_empty");

            }else if(isNaN(aux.destination_port_free_date)){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.destination_port_free_date_be_number");

            }else if(!common.isNullOrEmpty(aux.destination_port_free_date2) && isNaN(aux.destination_port_free_date2)){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.destination_port_free_date2_be_number");

            }else if(aux.destination_port_free_date<=0){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.destination_port_free_date_gt_zero");

            }
        }
         if(common.isNullOrEmpty(aux.estimated_pack_time)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.estimated_pack_time_not_empty");
        }if(common.isNullOrEmpty(aux.eta)){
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
        if (common.isNullOrEmpty(aux.actual_clearance_time)) {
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
        if (common.isNullOrEmpty(aux.truck_no)){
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
        if (rows.length>1&&(!common.isNullOrEmpty(aux.container_no)||!common.isNullOrEmpty(aux.seal_no))){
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
        if (common.isNullOrEmpty(aux.actual_arrival_factory_time)){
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
        if (common.isNullOrEmpty(aux.local_atd)){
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
        if (common.isNullOrEmpty(aux.local_ata)){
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
        if (common.isNullOrEmpty(aux.m_atd)){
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
        if (common.isNullOrEmpty(aux.m_ata)){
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

    var ob_id_list = common.arrayList();

    var user = $.userName;
    var user_list= $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll("label")
    if (user_list.length>0){
        user=user_list[0].label
    }
    var operate_log_list=common.arrayList()
    // 0、校验
    for (var i = 0; i < rows.length; i++) {
        if (common.isNullOrEmpty(rows[i].transport_mode)) {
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
    if(rows[0].execute_bu=='CMBU' || rows[0].execute_bu=='TBU'){
        var contact_list=$.queryService.select("md_contact_with_carrier").eq("party__type","carrier").eq("party__id",aux.carrier_id).findAll()
        if (contact_list.size()>0) {
            common.tmDesignateServprovCreateEmailFunc($,rows,aux,contact_list);
        }else {
            throw '选择的承运商'+aux.carrier+'未维护邮箱地址'
        }
        // 5.2、构造原货代数据
        // 5.2.1、按货代分组
        var map_by_serv = common.hashMap();
        for (var i = 0; i < rows.length; i++) {
            if (!map_by_serv[rows[i].carrier_id]) {
                var list1 = common.arrayList();
                list1.add(rows[i])
                map_by_serv[rows[i].carrier_id] = list1;
            }else {
                map_by_serv[rows[i].carrier_id].add(rows[i])
            }
        }
        // 5.2.2、分别发送取消邮件
        for (var key in map_by_serv) {
            var map = common.hashMap();
            map_by_serv.get(key)[0].require_etd = common.isNullOrEmpty(map_by_serv.get(key)[0].require_etd) ? map_by_serv.get(key)[0].require_etd : common.getDateStr(map_by_serv.get(key)[0].require_etd);
            map_by_serv.get(key)[0].require_eta = common.isNullOrEmpty(map_by_serv.get(key)[0].require_eta) ? map_by_serv.get(key)[0].require_eta : common.getDateStr(map_by_serv.get(key)[0].require_eta);
            map.put("carrier",map_by_serv.get(key)[0].carrier);
            map.put("carrier_id",map_by_serv.get(key)[0].carrier_id);

            var contact_cancel_list=$.queryService.select("md_contact_with_carrier").eq("party__type","carrier").eq("party__id",map_by_serv.get(key)[0].carrier_id).findAll()

            map.put("require_etd",map_by_serv.get(key)[0].require_etd);
            map.put("require_eta",map_by_serv.get(key)[0].require_eta);
            map.put("destination_port_free_date",map_by_serv.get(key)[0].destination_port_free_date);
            map.put("booking_remark",map_by_serv.get(key)[0].booking_remark);
            var cancel_reason = aux.cancel_reason;
            common.tmDesignateServprovCancelEmailFunc($,map_by_serv.get(key),map,cancel_reason,contact_cancel_list);
        }
    }

    // 3、更新新货代
    rows.forEach(function (row) {
        row.put("carrier_id",aux.carrier_id)
        row.put("carrier",aux.carrier)
    })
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
            map.put("source_location_id","")
            map.put("dest_location_id","")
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
    var update_map = common.hashMap()
    update_map.put("source_location_id",oblBatchUpdatePanel.source_location_id)
    if(!common.isNullOrEmpty(oblBatchUpdatePanel.source_location_id)){
        var location_list=$.queryService.select("md_location_with_contact_query").eq("id",oblBatchUpdatePanel.source_location_id).findAll()
        logmsg("--=查询到的起始地为"+common.toJson(location_list))
        if (location_list.size()>0){
            update_map.put("source_location_name",location_list[0].name);
            update_map.put("source_location_postal",location_list[0].postal_code);
            update_map.put("source_location_country",location_list[0].country);
            update_map.put("source_location_province",location_list[0].province);
            update_map.put("source_location_city",location_list[0].city);
            update_map.put("source_location_district",location_list[0].district);
            update_map.put("source_destination",location_list[0].description);
            update_map.put("source_contact_id",location_list[0].contact__id);
            update_map.put("source_contact_name",location_list[0].contact__name);
            update_map.put("source_contact_tel",location_list[0].contact__phone);
        }
    }
    update_map.put("dest_location_id",oblBatchUpdatePanel.dest_location_id)
    if(!common.isNullOrEmpty(oblBatchUpdatePanel.dest_location_id)){
        var location_list=$.queryService.select("md_location_with_contact_query").eq("id",oblBatchUpdatePanel.dest_location_id).findAll()
        if (location_list.size()>0){
            update_map.put("dest_location_name",location_list[0].name);
            update_map.put("dest_location_postal",location_list[0].postal_code);
            update_map.put("dest_location_country",location_list[0].country);
            update_map.put("dest_location_province",location_list[0].province);
            update_map.put("dest_location_city",location_list[0].city);
            update_map.put("dest_location_district",location_list[0].district);
            update_map.put("dest_location_detail",location_list[0].description);
            update_map.put("dest_contact_id",location_list[0].contact__id);
            update_map.put("dest_contact_name",location_list[0].contact__name);
            update_map.put("dest_contact_tel",location_list[0].contact__phone);
        }
    }
    logmsg("====更新的map为"+common.toJson(update_map))
    logmsg("====obl_id_list"+obl_id_list.size())
    var update = $.queryService.createUpdate("tm_order_base_line").in("id",obl_id_list);
    for (var key in update_map) {
        if (obl_id_list.size() > 1) {
            if (!common.isNullOrEmpty(update_map[key])) {
                logmsg("=====key"+key)
                update.set(key,update_map[key]);
            }
        }else {
            update.set(key,update_map[key]);
        }
    }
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
            if(row.released_qty>0){
                throw row.order_base_line_no+'已发放,不能回退'
            }else if(!(common.isNullOrEmpty(row.feedback_status) ||  row.feedback_status=='已取消台账')){
                throw row.order_base_line_no+'已使用台账,不能回退'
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
            shipping_advice_line= $.queryService.select("tm_scp_shipping_advice_line").eq("id",row.shipping_advice_line_id).findAll()[0]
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
            data.total_mw = common.isNullOrEmpty(data.power) ? 0 : (data.power/1000000).toFixed(4);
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
    if(order_base_id_delete_list.size()>0){
        //重新计算件毛体
        var ob_list=$.queryService.select("tm_order_base").in("id",order_base_id_delete_list).findAll()
        common.calculateOrderBaseWeightVolume($,ob_list,'不触发')
    }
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
// //基础订单明细-打开更新结算公司
// actions.tm_batch_update_sp_lines_open = function($,namespace, request, response) {
//     var rows = request.body.selectedRows;
//     var aux = request.body.aux;
//     var ob_list = aux.ob_list;
//     var selectAll = aux.selectAll;
//     if (rows.length>1){
//         rows[0].ac_set=""
//         rows[0]._TX_CODE="I"
//     }
//     rows.forEach(function (row) {
//         if (row.scp_deleted=='Y'){
//             //throw  '基础订单行号为'+row.order_base_line_xid+"的明细已有删除标识,不能更新结算公司"
//             throw  $.getProject().getMessageSourceAccessor().getMessage("response.tm_batch_update_sp_lines_open.have_deleted_sync", [row.order_base_line_no], "默认内容");
//         }
//     })
//
//     var ob_id_hashSet=new java.util.HashSet()
//     rows.forEach(function (row) {
//         ob_id_hashSet.add(row.order_base_id)
//     })
//
//     //检查是否有已发放和未发放的混合勾选操作
//     var check_ob_map = common.hashMap();
//     var count_new = 0;
//     var count_released = 0;
//     rows.forEach(function (row) {
//         if (!check_ob_map[row.order_base_id]) {
//             for (var i = 0; i < ob_list.length; i++) {
//                 if (ob_list[i].id == row.order_base_id) {
//                     check_ob_map.put(row.order_base_id,ob_list[i]);
//                     break;
//                 }
//             }
//         }
//         logmsg("===========check_ob_map==========" + check_ob_map);
//         if (!check_ob_map[row.order_base_id]) {
//             //throw '出错，请刷新后重试'
//             throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_batch_update_sp_lines_open.refresh");
//         }else {
//             if (check_ob_map[row.order_base_id].status == 'new' || check_ob_map[row.order_base_id].status == 'release_cancel') {
//                 count_new++;
//             }else {
//                 count_released++;
//             }
//         }
//     })
//     logmsg("===========count_new==========" + count_new);
//     logmsg("===========count_released==========" + count_released);
//     if (count_new > 0 && count_released > 0) {
//         //throw '已发放的基础订单的明细，不能批量操作修改结算公司，请单独操作'
//         throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_batch_update_sp_lines_open.alone_operate");
//     }else if (count_new == 0 && count_released == 0) {
//         throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_batch_update_sp_lines_open.refresh");
//
//     }
//     if (count_released > 0 && count_new == 0) {
//         // 全部是已发放的基础订单，直接同步并提示
//         var msg = '';
//         ob_id_hashSet.forEach(function (ob_id) {
//             var ac_set = check_ob_map[ob_id].clearing_company;
//             if (common.isNullOrEmpty(ac_set)) {
//                 //查询已发放明细的结算公司信息
//                 var select_acset_line_sql = "select ac_set from tri_tm_order_base_line where order_base_id = '"+ ob_id +"' and released_qty > 0 and ac_set is not null order by insert_date desc";
//                 var select_acset_line = $.queryService.jdbcTemplate.queryForList(select_acset_line_sql);
//                 if (select_acset_line.length > 0) {
//                     ac_set = select_acset_line[0].ac_set;
//                     $.queryService.createUpdate("tm_order_base").eq("id",ob_id).set("clearing_company",ac_set).update()
//                 }
//             }
//             var update_sql = "UPDATE tri_tm_order_base_line SET ac_set='"+ ac_set +"' " +"WHERE (order_base_id = '"+ ob_id +"' ) AND (ac_set <> '"+ ac_set +"' or ac_set is null) and scp_deleted <> 'Y' and (released_qty <= 0 or released_qty is null)"
//             logmsg("===========update_sql==========" + update_sql);
//             $.queryService.jdbcTemplate.update(update_sql)
//             //msg = msg + "基础订单["+ (_isNullOrEmpty(ob_id) ? '' : ob_id.toString().replace("TRINA.","")) +"]下明细结算公司已同步为["+ ac_set +"]，BU已同步为["+ bu +"];\n\t";
//             msg+=$.getProject().getMessageSourceAccessor().getMessage("response.tm_batch_update_sp_lines_open.clearing_company_sync", [check_ob_map[ob_id].order_base_no,ac_set], "默认内容");
//         })
//         response.setCode('refresh');
//         response.setMessageDurative(true);
//         response.setMessage(msg);
//     }else {
//         logmsg("====打开panel"+common.toJson(rows[0]))
//         response.setCode('dataset')
//         response.appendCode('raw_event')
//         response.appendData({
//             'name': 'reservoir_area_data',
//             'value': rows[0]
//         })
//         response.appendData(common.arrayList({
//             'rawEventName': 'reservoir_area_data.showDialog',
//             'rawEventData': 'data'
//         }))
//     }
// }
// //基础订单明细-批量更新结算公司-确认
// actions.tm_batch_update_ac_set = function($,namespace, request, response) {
//     var aux = request.body.aux;
//     var ac_set=aux.ac_set.ac_set
//     logmsg("=====选择的数据为"+common.toJson(aux))
//     if (common.isNullOrEmpty(ac_set)){
//         //throw '结算公司必填！'
//         throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_batch_update_ac_set.ac_set_not_empty");
//     }
//     //明细数据
//     var rows=aux.rows
//     logmsg("========rows的长度为"+rows.length)
//     logmsg("========rows为"+common.toJson(rows))
//     var selectAll=aux.selectAll
//     //基础订单数据
//     var headrows=aux.headrows
//     if (selectAll){
//         //全选,则把未勾选的明细也添加上
//         var ob_id_list=common.arrayList()
//         headrows.forEach(function (head) {
//             ob_id_list.add(head.id)
//         })
//         var obl_id_list=common.arrayList()
//         rows.forEach(function (row) {
//             obl_id_list.add(row.id)
//         })
//         var other_obl_list=$.queryService.select("tm_order_base_line_query").in("order_base_id",ob_id_list).notIn("id",obl_id_list).findAll()
//         rows.addAll(other_obl_list)
//     }
//     logmsg("========newrows的长度为"+rows.length)
//     logmsg("========newrows为"+common.toJson(rows))
//
//     //按基础订单号分组,把基础订单号下的明细的结算公司和bu一起更新
//     var map = rows.stream().collect(Collectors.groupingBy(function (row) {
//         return row.order_base_id
//     }));
//     map.forEach(function (key,list) {
//         var list=$.queryService.select("tm_order_base").eq("id",key).findAll("order_base_no","status","push_cms")
//         if (list.length){
//             if(list[0].status =='partial_released' || list[0].status =='released'){
//                 //throw "基础订单号为"+list[0].order_base_xid+"已发放,不能更新结算公司"
//                 throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_batch_update_ac_set.released_not_update_ac_set",[list[0].order_base_no],'默认内容');
//             }
//         }
//         $.queryService.createUpdate("tm_order_base_line").eq("order_base_id", key).ne("scp_deleted","Y")
//             .set("ac_set", ac_set)
//             .update()
//         //更新基础订单头的clearing_company和bu
//         $.queryService.createUpdate("tm_order_base").eq("id", key)
//             .set("clearing_company", ac_set)
//             .update()
//         //更新订单上的结算公司和bu
//         $.queryService.createUpdate("tm_order_release").eq("order_base_id", key)
//             .set("clearing_company", ac_set)
//             .update()
//     })
//     response.code = "none";
//     response.message = "更新成功";
// }

/*基础订单明细-批量更新结算公司*/
actions.tm_batch_update_sp_lines_open = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    var ob_list = aux.ob_list;
    var selectAll = aux.selectAll;
    logmsg("===========ob_list==========" + ob_list);
    logmsg("===========selectAll==========" + selectAll);
    if (rows.length>1){
        rows[0].ac_set=""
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
//基础订单明细-批量更新结算公司
actions.tm_batch_update_ac_set = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows=aux.rows
    var ac_set=aux.ac_set.ac_set
    if (common.isNullOrEmpty(ac_set)){
        //throw '结算公司必填！'
       throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_batch_update_ac_set.ac_set_not_empty");
    }
    logmsg("=======new_ac_set========" +ac_set);
    var obl_id_list=common.arrayList()
    rows.forEach(function (row){
        obl_id_list.add(row.id)
    })
    logmsg("=======order_base_list========" + obl_id_list);

    $.queryService.createUpdate("tm_order_base_line").in("id", obl_id_list)
        .set("ac_set", ac_set).update()
    response.message=$.getProject().getMessageSourceAccessor().getMessage("response.tmBatchUpdateNewAcSetPanelSubmit.success");
}
/*基础订单明细-批量更新账套打开panel*/
actions.tm_batch_update_new_ac_set_open = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    var ob_list = aux.ob_list;
    var selectAll = aux.selectAll;
    logmsg("===========ob_list==========" + ob_list);
    logmsg("===========selectAll==========" + selectAll);
    if (rows.length>1){
        rows[0].new_ac_set=""
        rows[0].ac_set=""
        rows[0].gd_no=""
        rows[0].volume=""
        rows[0].net_weight=""
        rows[0].sales_route=""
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
//基础订单明细-批量更新账套等
actions.tmBatchUpdateNewAcSetPanelSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows=aux.rows
    var BatchUpdateNewAcSetPanel=aux.BatchUpdateNewAcSetPanel
    if (common.isNullOrEmpty(BatchUpdateNewAcSetPanel.new_ac_set) && rows.length==1){
        //throw '账套必填！'
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmBatchUpdateNewAcSetPanelSubmit.new_ac_set_not_empty");
    }
    if (common.isNullOrEmpty(BatchUpdateNewAcSetPanel.ac_set)  && rows.length==1){
        //throw '结算公司必填！'
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_batch_update_ac_set.ac_set_not_empty");
    }
    logmsg("=======new_ac_set========" + BatchUpdateNewAcSetPanel.new_ac_set);
    var obl_id_list=common.arrayList()
    rows.forEach(function (row){
        obl_id_list.add(row.id)
    })
    var update_map=common.hashMap(
        "ac_set",BatchUpdateNewAcSetPanel.ac_set,
        "new_ac_set",BatchUpdateNewAcSetPanel.new_ac_set,
        "sales_route",BatchUpdateNewAcSetPanel.sales_route
    )
    var update= $.queryService.createUpdate("tm_order_base_line").in("id", obl_id_list)
    logmsg("=======order_base_list========" + obl_id_list);
    for (var key in update_map) {
        if (obl_id_list.size() > 1) {
            if (!common.isNullOrEmpty(update_map[key])) {
                update.set(key,update_map[key]);
            }
        }else {
            update.set(key,update_map[key]);
        }
    }
    update.update()
    //批量更新运输订单明细和运单明细
    var orl_list=$.queryService.select("tm_order_release_line").in("order_base_line_id",obl_id_list).findAll("id")
    if(orl_list.size()>0){
        var orl_id_list=common.arrayList()
        orl_list.forEach(function (orl){
            orl_id_list.add(orl.id)
        })
        var update1=$.queryService.createUpdate("tm_order_release_line").in("id", orl_id_list)
        for (var key in update_map) {
            if (obl_id_list.size() > 1) {
                if (!common.isNullOrEmpty(update_map[key])) {
                    update1.set(key,update_map[key]);
                }
            }else {
                update1.set(key,update_map[key]);
            }
        }
        update1.update()
    }
    var spl_list=$.queryService.select("tm_shipment_line").in("order_base_line_id",obl_id_list).findAll("id")
    if(spl_list.size()>0){
        var spl_id_list=common.arrayList()
        spl_list.forEach(function (spl){
            spl_id_list.add(spl.id)
        })
        var update2=$.queryService.createUpdate("tm_shipment_line").in("id", spl_id_list)
        for (var key in update_map) {
            if (obl_id_list.size() > 1) {
                if (!common.isNullOrEmpty(update_map[key])) {
                    update2.set(key,update_map[key]);
                }
            }else {
                update2.set(key,update_map[key]);
            }
        }
        update2.update()
    }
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
    var row=common.hashMap(
        "shipment_no",null
    )
    response.appendData({
        'name': 'shipment_no_data',
        'value': row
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
    if(common.isNullOrEmpty(shipment_no)){
        throw '未选择正确的运单号'
    }
    var rows=aux.rows
    var shipment_line_list=common.arrayList()
    var orl_list=common.arrayList()
    var shipment=$.queryService.select("tm_shipment_query").eq("shipment_no",shipment_no).find()
    logmsg("=======添加至运单的运单信息为"+common.toJson(shipment))
    if(shipment.confirm_status=='CONFIRMED' || shipment.confirm_status=='CLOSED'){
        throw shipment_no+'已确认/关闭,不能添加'
    }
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
    var shipment_no_list=common.arrayList()
    var data_vase_version_list=$.queryService.select("tm_order_base_line").eq("id",rows[0].id).findAll("version")
    if(rows[0].version!=data_vase_version_list[0].version){
        throw '勾选数据已被修改,请刷新重试'
    }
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
        if (common.isNullOrEmpty(row.net_weight) || row.net_weight<=0){
            throw  '基础订单行号为'+row.order_base_line_no+'的毛重不能为空'
        }
        if (common.isNullOrEmpty(row.gd_no)){
            throw  '基础订单行号为'+row.order_base_line_no+'的关单号不能为空'
        }
        //如果功率大于0,更新运输订单和运单上的总功率
        var total_power=0
        if (row.power>0){
            total_power=row.power * row.unreleased_qty
        }

        logmsg("====明细总功率为"+total_power)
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
        //运输订单信息
        var orrs=$.queryService.select("tm_order_release").eq("id",shipment.order_release_id)
                    .findAll("total_mw","qty","customer_name","pi_no","early_pickup_date","order_no","id","power","pallets")

        //发放数量计算
        var qty_item=$.queryService.select("tm_order_base_line").eq("id",row.id).find()
        /*构造运单明细*/
        var insert_map=common.hashMap()
        insert_map.put("order_base_line_id",row.id)
        insert_map.put("order_base_line_no",row.order_base_line_no)
        insert_map.put("shipping_advice_id",row.shipping_advice_id)
        insert_map.put("shipping_advice_no",row.shipping_advice_no)
        insert_map.put("shipping_advice_line_id",row.shipping_advice_line_id)
        insert_map.put("shipping_advice_line_no",row.shipping_advice_line_no)
        insert_map.put("order_release_id",orrs[0].id)
        insert_map.put("order_release_no",orrs[0].order_no)
        insert_map.put("shipment_id",shipment.id)
        insert_map.put("shipment_no",shipment_no)
        insert_map.put("lot_no",row.lot_no)
        insert_map.put("gpi",row.gpi_no)
        insert_map.put("new_ac_set",row.new_ac_set)
        insert_map.put("qty",row.unreleased_qty)
        insert_map.put("pallets",row.unreleased_pallets)
        insert_map.put("product_id",row.product_id)
        insert_map.put("product_name",row.product_name)
        insert_map.put("product_code",row.product_code)
        insert_map.put("product_type",row.product_type)
        insert_map.put("sales_route",row.sales_route)
        insert_map.put("gd_no",row.gd_no)
        insert_map.put("net_weight",row.net_weight)
        insert_map.put("volume",row.volume)
        insert_map.put("quantity",row.quantity)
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
        if(!common.isNullOrEmpty(insert_map.source_location_id)){
            var location_list=$.queryService.select("md_location").eq("id",insert_map.source_location_id).findAll();
            insert_map.put("source_location_country",location_list[0].country)
            insert_map.put("source_location_name",location_list[0].name)
            insert_map.put("source_location_province",location_list[0].province)
            insert_map.put("source_location_city",location_list[0].city)
            insert_map.put("source_location_district",location_list[0].district)
            insert_map.put("source_location_description",location_list[0].description)
        }
        if(!common.isNullOrEmpty(insert_map.dest_location_id)){
            var location_list=$.queryService.select("md_location").eq("id",insert_map.dest_location_id).findAll();
            insert_map.put("dest_location_name",location_list[0].name)
            insert_map.put("dest_location_country",location_list[0].country)
            insert_map.put("dest_location_province",location_list[0].province)
            insert_map.put("dest_location_city",location_list[0].city)
            insert_map.put("dest_location_district",location_list[0].district)
            insert_map.put("dest_location_description",location_list[0].description)
        }
        var check_is_free_qty_length=$.queryService.select("tm_shipment_line").eq("is_free_qty","1").eq("order_base_line_id",row.id).count();
        if (check_is_free_qty_length <= 0) {
            if (((row.unreleased_qty + row.released_qty) == row.qty) && !common.isNullOrEmpty(row.free_qty) && row.free_qty > 0) {
                insert_map.put("free_qty",row.free_qty)  //free_qty
                insert_map.put("is_free_qty",'1')  //is_free_qty
            }else {
                insert_map.put("free_qty",0)  //free_qty
                insert_map.put("is_free_qty",'0')  //is_free_qty
            }
        }
        insert_map.put("power",row.power)
        insert_map.put("total_power",(common.isNullOrEmpty(row.power)?0:row.power)*(common.isNullOrEmpty(row.unreleased_qty)?0:row.unreleased_qty))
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
        insert_map.put("out_bond_inco_term",row.out_bond_inco_term)
        insert_map.put("customer_inco_term",row.customer_inco_term)
        insert_map.put("out_bond_ac_set",row.out_bond_ac_set)
        var other_shipment_list=$.queryService.select("tm_shipment").eq("order_release_id",orrs[0].id).findAll("id","shipment_no","shipment_type","power","qty","pallets")
        if(other_shipment_list.size()>0){
            other_shipment_list.forEach(function (other_lane){
                var other_lane_type_map=common.hashMap()
                other_lane_type_map.putAll(insert_map)
                other_lane_type_map.put("shipment_id",other_lane.id)
                other_lane_type_map.put("shipment_no",other_lane.shipment_no)
                shipment_no_list.add(other_lane.shipment_no)
                if (other_lane.shipment_type=='3'){
                    other_lane_type_map.put("source_location_id",ob.port_of_source_location_id)
                    other_lane_type_map.put("dest_location_id",ob.port_of_dest_location_id)
                }else if(other_lane.shipment_type=='4'){
                    other_lane_type_map.put("source_location_id",ob.port_of_dest_location_id)
                    other_lane_type_map.put("dest_location_id",row.dest_location_id)
                }else if(other_lane.shipment_type=='2'){
                    other_lane_type_map.put("source_location_id",row.source_location_id)
                    other_lane_type_map.put("dest_location_id",ob.port_of_source_location_id)
                }else{
                    other_lane_type_map.put("source_location_id",row.source_location_id)
                    other_lane_type_map.put("dest_location_id",row.dest_location_id)
                }
                if(!common.isNullOrEmpty(other_lane_type_map.source_location_id)){
                    var location_list=$.queryService.select("md_location").eq("id",other_lane_type_map.source_location_id).findAll();
                    other_lane_type_map.put("source_location_country",location_list[0].country)
                    other_lane_type_map.put("source_location_name",location_list[0].name)
                    other_lane_type_map.put("source_location_province",location_list[0].province)
                    other_lane_type_map.put("source_location_city",location_list[0].city)
                    other_lane_type_map.put("source_location_district",location_list[0].district)
                    other_lane_type_map.put("source_location_description",location_list[0].description)
                }
                if(!common.isNullOrEmpty(other_lane_type_map.dest_location_id)){
                    var location_list=$.queryService.select("md_location").eq("id",other_lane_type_map.dest_location_id).findAll();
                    other_lane_type_map.put("dest_location_name",location_list[0].name)
                    other_lane_type_map.put("dest_location_country",location_list[0].country)
                    other_lane_type_map.put("dest_location_province",location_list[0].province)
                    other_lane_type_map.put("dest_location_city",location_list[0].city)
                    other_lane_type_map.put("dest_location_district",location_list[0].district)
                    other_lane_type_map.put("dest_location_description",location_list[0].description)
                }
                var numbers=0;
                // var lineLenth=$.queryService.select("tm_shipment_line").eq("shipment_id",other_lane.id).findAll("id")
                // if (lineLenth.length){
                //     numbers=lineLenth.length
                // }
                // other_lane_type_map.put("shipment_line_no",other_lane.shipment_no+"-"+common.PrefixInteger(numbers+1,5))
                var lineNoSql = "select max(line.shipment_line_no) as bs_line_no from tri_tm_shipment_line line where line.shipment_id = '"+ other_lane.id +"'";
                var lineNoList = $.queryService.jdbcTemplate.queryForList(lineNoSql);
                if (lineNoList.length > 0 && !common.isNullOrEmpty(lineNoList[0].bs_line_no)) {
                  var bsLineNoList = lineNoList[0].bs_line_no.toString().split('-');
                  if (bsLineNoList.length > 1) {
                    var newBsLineNo = parseInt(bsLineNoList[1])+count+1;
                    other_lane_type_map.put("shipment_line_no",other_lane.shipment_no+"-"+common.PrefixInteger(newBsLineNo,5))
                  }else {
                    other_lane_type_map.put("shipment_line_no",other_lane.shipment_no+"-"+common.PrefixInteger(count+1,5))
                  }
                }else {
                  other_lane_type_map.put("shipment_line_no",other_lane.shipment_no+"-"+common.PrefixInteger(count+1,5))
                }
                shipment_line_list.add(other_lane_type_map)
            })
        }
        logger.info("shipment_line_list======:"+shipment_line_list.size())
        //添加订单明细
        var orl_map=common.hashMap()
        logmsg("=====此时row为"+common.toJson(row))
        // var length=0
        // var lengths=$.queryService.select("tm_order_release_line").eq("order_release_id",orrs[0].id).findAll("id")
        // if (lengths.length){
        //     length=lengths.length
        // }
        // length+=count
        // var order_release_line_no = orrs[0].order_no + '-' + common.PrefixInteger(length+1,5);

        var orLineNoSql = "select max(line.order_line_no) as or_line_no from tri_tm_order_release_line line where line.order_release_id = '"+ orrs[0].id +"'";
        var orLineNoList = $.queryService.jdbcTemplate.queryForList(orLineNoSql);
        if (orLineNoList.length > 0 && !common.isNullOrEmpty(orLineNoList[0].or_line_no)) {
          var orLineNoList = orLineNoList[0].or_line_no.toString().split('-');
          if (orLineNoList.length > 1) {
            var newOrLineNo = parseInt(orLineNoList[1])+count+1;
            orl_map.put("order_line_no",orrs[0].order_no+"-"+common.PrefixInteger(newOrLineNo,5))
          }else {
            orl_map.put("order_line_no",orrs[0].order_no+"-"+common.PrefixInteger(count+1,5))
          }
        }else {
          orl_map.put("order_line_no",orrs[0].order_no+"-"+common.PrefixInteger(count+1,5))
        }

        // orl_map.put("order_line_no",order_release_line_no)
        orl_map.put("order_release_id",orrs[0].id)
        orl_map.put("order_no",orrs[0].order_no)
        orl_map.put("order_base_line_id",row.id)
        orl_map.put("order_base_line_no",row.order_base_line_no)
        orl_map.put("shipping_advice_refer_id",row.shipping_advice_refer_id)
        orl_map.put("shipping_advice_line_no",row.shipping_advice_line_no)
        orl_map.put("shipping_advice_id",row.shipping_advice_id)
        orl_map.put("shipping_advice_line_id",row.shipping_advice_line_id)
        var check_is_free_qty_length=$.queryService.select("tm_order_release_line").eq("is_free_qty","1").eq("order_base_line_id",row.id).count();
        if (check_is_free_qty_length <= 0) {
            if (((row.unreleased_qty + row.released_qty) == row.qty) && !common.isNullOrEmpty(row.free_qty) && row.free_qty > 0) {
                insert_map.put("free_qty",row.free_qty)  //free_qty
                insert_map.put("is_free_qty",'1')  //is_free_qty
            }else {
                insert_map.put("free_qty",0)  //free_qty
                insert_map.put("is_free_qty",'0')  //is_free_qty
            }
        }
        orl_map.put("weight",row.weight_per_pallet)
        orl_map.put("volume",row.volume_per_pallet)
        orl_map.put("pallets",row.unreleased_pallets)
        orl_map.put("qty",row.unreleased_qty)
        orl_map.put("lot_no",row.lot_no)
        orl_map.put("product_id",row.product_id)
        orl_map.put("product_name",row.product_name)
        orl_map.put("product_code",row.product_code)
        orl_map.put("product_type",row.product_type)
        orl_map.put("gpi",row.gpi_no)
        orl_map.put("power",(_isNullOrEmpty(row.power) ? 0 : row.power))
        if(_isNullOrEmpty(row.power)){
            orl_map.put("total_power", 0 )
        }else{
            orl_map.put("total_power",row.power * row.unreleased_qty)
        }
        orl_map.put("insert_user",$.userName)
        orl_map.put("reservoir_area",row.reservoir_area)
        orl_map.put("reservoir_area_id",row.reservoir_area_id)
        orl_map.put("reservoir_area_code",row.reservoir_area_code)
        orl_map.put("warehouse_id",row.warehouse_id)
        orl_map.put("warehouse_name",row.warehouse_name)
        orl_map.put("warehouse_code",row.warehouse_code)
        orl_map.put("sales_route",row.sales_route)
        orl_map.put("out_bond_inco_term",row.out_bond_inco_term)
        orl_map.put("customer_inco_term",row.customer_inco_term)
        orl_map.put("out_bond_ac_set",row.out_bond_ac_set)
        orl_map.put("gd_no",row.gd_no)
        orl_map.put("net_weight",row.net_weight)
        orl_map.put("volume",row.volume)
        orl_map.put("quantity",row.quantity)
        if (shipment.shipment_type=='3'){
            orl_map.put("source_location_id",ob.port_of_source_location_id)
            orl_map.put("dest_location_id",ob.port_of_dest_location_id)
        }else if(shipment.shipment_type=='4'){
            orl_map.put("source_location_id",ob.port_of_dest_location_id)
            orl_map.put("dest_location_id",row.dest_location_id)
        }else if(shipment.shipment_type=='2'){
            orl_map.put("source_location_id",row.source_location_id)
            orl_map.put("dest_location_id",ob.port_of_source_location_id)
        }else{
            orl_map.put("source_location_id",row.source_location_id)
            orl_map.put("dest_location_id",row.dest_location_id)
        }
        if(!common.isNullOrEmpty(orl_map.source_location_id)){
            var location_list=$.queryService.select("md_location").eq("id",orl_map.source_location_id).findAll();
            orl_map.put("source_location_country",location_list[0].country)
            orl_map.put("source_location_name",location_list[0].name)
            orl_map.put("source_location_province",location_list[0].province)
            orl_map.put("source_location_city",location_list[0].city)
            orl_map.put("source_location_district",location_list[0].district)
            orl_map.put("source_location_description",location_list[0].description)
        }
        if(!common.isNullOrEmpty(orl_map.dest_location_id)){
            var location_list=$.queryService.select("md_location").eq("id",orl_map.dest_location_id).findAll();
            orl_map.put("dest_location_name",location_list[0].name)
            orl_map.put("dest_location_country",location_list[0].country)
            orl_map.put("dest_location_province",location_list[0].province)
            orl_map.put("dest_location_city",location_list[0].city)
            orl_map.put("dest_location_district",location_list[0].district)
            orl_map.put("dest_location_description",location_list[0].description)
        }
        orl_list.add(orl_map)
        index_i++
        count++
        row.released_qty=qty_item.released_qty+row.unreleased_qty
        row.unreleased_qty=qty_item.unreleased_qty-row.unreleased_qty
        row.released_pallets=qty_item.released_pallets+row.unreleased_pallets
        row.unreleased_pallets=qty_item.unreleased_pallets-row.unreleased_pallets
    })



    //插入订单明细
    if (orl_list.length){
        logmsg("======订单明细为"+common.toJson(orl_list))
        $.queryService.batchInsert("tm_order_release_line", orl_list);
    }
    //插入运单明细
    var shipment_no_list=common.arrayList()
    if (shipment_line_list.length){
        shipment_line_list.forEach(function (shipment_line){
            shipment_no_list.add(shipment_line.shipment_no)
            if(orl_list.size()>0){
                orl_list.forEach(function (orl){
                    if(shipment_line.order_base_line_id==orl.order_base_line_id){
                        //根据基础订单明细id找到对应的订单
                        shipment_line.put("order_release_line_id",orl.id)
                        shipment_line.put("order_release_line_no",orl.order_line_no)
                    }
                })
            }
        })
        logmsg("======运单明细为"+common.toJson(shipment_line_list))
        $.queryService.batchInsert("tm_shipment_line", shipment_line_list);
    }


    //更新基础订单明细的发放数量
    logmsg("=====row为"+common.toJson(rows))
    $.queryService.batchUpdate("tm_order_base_line",rows,"unreleased_qty","released_qty","unreleased_pallets","released_pallets");
    ob_gid_set.forEach(function (order_base_gid) {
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

    var sp_list=$.queryService.select("tm_shipment_line").ne("scp_deleted","Y").in("shipment_no",shipment_no_list).findAll("pallets","qty","power","shipment_no")
    var sp_map = sp_list.stream().collect(Collectors.groupingBy(function (row) {
        return row.shipment_no
    }));
    sp_map.forEach(function (key,list){
        var ck_power=""
        var shipment_loadbox_list=$.queryService.select("tm_shipment_loadbox").eq("shipment_no",key).findAll("power")
        if(shipment_loadbox_list.size()>0){
            ck_power=shipment_loadbox_list[0].power
        }
        if(list.size()>0){
            var power=0
            var qty=0
            var pallets=0
            list.forEach(function (sp){
                qty+=sp.qty
                pallets+=sp.pallets
                if(common.isNullOrEmpty(ck_power)){
                    power+=sp.power*sp.qty
                }else{
                    power+=ck_power*sp.qty
                }
            })
            $.queryService.createUpdate("tm_shipment").eq("shipment_no",key)
                .set("power",power)
                .set("total_mw",power/1000000)
                .set("qty",qty)
                .set("pallets",pallets).update()
        }
    })
    var orl_count_list=$.queryService.select("tm_order_release_line").ne("scp_deleted","Y").eq("order_release_id",shipment.order_release_id).findAll("pallets","qty","power")
    if(orl_count_list.size()>0){
        var power=0
        var qty=0
        var pallets=0
        orl_count_list.forEach(function (orl){
            qty+=orl.qty
            pallets+=orl.pallets
            power+=orl.power*orl.qty
        })
        $.queryService.createUpdate("tm_order_release").eq("id",shipment.order_release_id)
            .set("power",power)
            .set("total_mw",power/1000000)
            .set("qty",qty)
            .set("pallets",pallets).update()
    }

    var task = $.newTaskContext('spl_match_ac_set_task')
    var args=[]
    args[0]=$.queryService.select("tm_shipment").in("shipment_no",shipment_no_list).findAll()
    $.task(task, args)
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
            var o_warehouse = common.isNullOrEmpty(JSON.parse(data.x_return_mesg).o_warehouse) ? null : JSON.parse(data.x_return_mesg).o_warehouse
            var o_whseid = common.isNullOrEmpty(JSON.parse(data.x_return_mesg).o_whseid) ? null : JSON.parse(data.x_return_mesg).o_whseid
            var p_batch = common.isNullOrEmpty(JSON.parse(data.x_return_mesg).p_batch) ? null : JSON.parse(data.x_return_mesg).p_batch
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
    $.queryService.insert("tm_interface_log",interface_log_map);
    response.code = "none";
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_get_warehouse_info.success");
}

//CMBU国际基础订单发放校验公共方法
common.tmObSeaCheckToReleaseCmbu = function($,tmOrderBaseDataBase,tmOrderBaseLines,check_map,type_check_map){
  //1、基础订单校验
  //1.2、校验是否需要订舱委托且是否订舱委托完成
  if (_isNullOrEmpty(tmOrderBaseDataBase.transport_mode)) {
    //基础订单[{0}]未填写运输方式
    var args=[tmOrderBaseDataBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoTransportMode", args, "默认内容");
  }
  if (tmOrderBaseDataBase.booking_status == 'unbooking' || tmOrderBaseDataBase.booking_status == 'booking_commission' || _isNullOrEmpty(tmOrderBaseDataBase.booking_status)) {
    // 未订舱委托，则校验是否需要订舱委托--海运非F条款
    if (tmOrderBaseDataBase.inco_term != 'FOB' && tmOrderBaseDataBase.inco_term != 'FCA') {
      if (tmOrderBaseDataBase.transport_mode == '2' || tmOrderBaseDataBase.transport_mode == '3') {
        //基础订单[{0}]未完成订舱委托
        var args=[tmOrderBaseDataBase.order_base_no]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoBookingConfirm", args, "默认内容");
      }
    }
  }
  if(tmOrderBaseDataBase.booking_status!='booking_completed' && (tmOrderBaseDataBase.transport_mode == '2' || tmOrderBaseDataBase.transport_mode == '3')){
      throw tmOrderBaseDataBase.order_base_no+"未订舱确认,不能发放"
  }

  //1.3、托书号/订舱号、提单号不能同时为空
  var booking_no_str = "";
  if (_isNullOrEmpty(tmOrderBaseDataBase.bl_no) && _isNullOrEmpty(tmOrderBaseDataBase.booking_no)) {
    //基础订单[{0}]的托书号/订舱号和提单号不能全部为空
    var args=[tmOrderBaseDataBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoBookingNoOrBlNo", args, "默认内容");
  }else if (_isNullOrEmpty(tmOrderBaseDataBase.bl_no) && !_isNullOrEmpty(tmOrderBaseDataBase.booking_no)) {
    booking_no_str = tmOrderBaseDataBase.booking_no;
  }else if (!_isNullOrEmpty(tmOrderBaseDataBase.bl_no) && _isNullOrEmpty(tmOrderBaseDataBase.booking_no)) {
    booking_no_str = tmOrderBaseDataBase.bl_no;
  }

  //1.4、校验预计提货时间是否填写
  if (_isNullOrEmpty(tmOrderBaseDataBase.early_pickup_date)) {
    //基础订单[{0}]未填写预计提货时间
    var args=[tmOrderBaseDataBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoEarlyPickDate", args, "默认内容");
  }

  //1.5、订单类型校验
  if (common.isNullOrEmpty(tmOrderBaseDataBase.order_type)) {
    //基础订单[{0}]的订单类型不能为空
    var args=[tmOrderBaseDataBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoOrderType", args, "默认内容");
  }else {
    var order_type_check_list = common.arrayList();
    if (!check_map.order_type) {
      // check_map里没有订单类型校验数据
      check_map.order_type = $.queryService.select("choice").eq("category","order_type_cmbu").findAll();
    }
    order_type_check_list = check_map.order_type;
    var check_order_type = true;
    for (var k = 0; k < order_type_check_list.length; k++) {
      if (order_type_check_list[k].value == tmOrderBaseDataBase.order_type) {
        check_order_type = false;
        break;
      }
    }
    if (check_order_type) {
      //基础订单[{0}]的订单类型填写错误
      var args=[tmOrderBaseDataBase.order_base_no]
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBWrongOrderType", args, "默认内容");
    }
  }

  //1.6、贸易条款-仅非空校验
  if (common.isNullOrEmpty(tmOrderBaseDataBase.inco_term)) {
    //基础订单[{0}]的贸易条款不能为空
    var args=[tmOrderBaseDataBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoIncoTerm", args, "默认内容");
  }
  // else {
  //   var inco_term_check_list = common.arrayList();
  //   if (!check_map.inco_term) {
  //     check_map.inco_term = $.queryService.select("inco_term").findAll();
  //   }
  //   inco_term_check_list = check_map.inco_term;
  //   var check_inco_term = true;
  //   for (var k = 0; k < inco_term_check_list.length; k++) {
  //     if (inco_term_check_list[k].inco_term == tmOrderBaseDataBase.inco_term) {
  //       check_inco_term = false;
  //       break;
  //     }
  //   }
  //   if (check_inco_term) {
  //     //基础订单[{0}]的贸易条款填写错误
  //     var args=[tmOrderBaseDataBase.order_base_no]
  //     throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBWrongIncoTerm", args, "默认内容");
  //   }
  // }

  //1.7、eFlow号相关校验
  if (!common.isNullOrEmpty(tmOrderBaseDataBase.eflow)) {
    // eFlow号不为空，eFlow号是否填写错误
    if(!/^[0-9]*$/.test(tmOrderBaseDataBase.eflow)){
        //基础订单[{0}]的eFlow号[{1}]无效
        var args=[tmOrderBaseDataBase.order_base_no,tmOrderBaseDataBase.eflow]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoLotNo", args, "默认内容");
    }
  }else {
    // eFlow号为空
    // 销售区域是否对应成本中心
    // 销售区域
    if (!common.isNullOrEmpty(tmOrderBaseDataBase.sales_area)) {
      // 销售区域不为空时，查询基础数据对应关系-SALE_ZONE_TO_COST_CENTER
      var sales_area_check_list = common.arrayList();
      if (!check_map.sales_area) {
        var sql = "select sou1,sou2,des from tri_md_base_data where query_type='SALE_ZONE_TO_COST_CENTER' and sou1 is not null group by sou1,sou2,des order by sou2";
        check_map.sales_area = $.queryService.jdbcTemplate.queryForList(sql);
      }
      sales_area_check_list = check_map.sales_area;
      var check_sales_area = true;
      for (var i = 0; i < sales_area_check_list.length; i++) {
        if (sales_area_check_list[i].sou1 == tmOrderBaseDataBase.sales_area) {
          check_sales_area = false;
          break;
        }
      }
      if (check_sales_area) {
        //基础订单[{0}]的销售区域[{1}]不在对应关系内
        var args=[tmOrderBaseDataBase.order_base_no,tmOrderBaseDataBase.sales_area]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBWrongSalesAreaToBaseData", args, "默认内容");
      }
    }
  }

  // //1.8、船公司----船公司校验去除？
  // if (!common.isNullOrEmpty(tmOrderBaseDataBase.shipowner)) {
  //   // 船公司不为空时，校验填写是否正确
  //   var shipowner_check_list = common.arrayList();
  //   if (!check_map.shipowner) {
  //     check_map.shipowner = $.queryService.select("md_party").eq("type","shipowner").findAll("code");
  //   }
  //   shipowner_check_list = check_map.shipowner;
  //   var check_shipowner = true;
  //   for (var i = 0; i < shipowner_check_list.length; i++) {
  //     if (shipowner_check_list[i].code == tmOrderBaseDataBase.shipowner) {
  //       check_shipowner = false;
  //       break;
  //     }
  //   }
  //   if (check_shipowner) {
  //     //基础订单[{0}]的船公司[{1}]填写错误
  //     var args=[tmOrderBaseDataBase.order_base_no,tmOrderBaseDataBase.shipowner]
  //     throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBWrongShipowner", args, "默认内容");
  //   }
  // }

  //1.9、始发地/目的地/起运港/目的港
  if (common.isNullOrEmpty(tmOrderBaseDataBase.port_of_source_location_id)) {
    //起运港为空
    if (tmOrderBaseDataBase.inco_term != 'FCA' ) {
      //F条款起运港不能为空
      //基础订单[{0}]的起运港不能为空
      var args=[tmOrderBaseDataBase.order_base_no]
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoSourcePort", args, "默认内容");
    }
  }
  if (common.isNullOrEmpty(tmOrderBaseDataBase.port_of_dest_location_id)) {
    if (tmOrderBaseDataBase.inco_term != 'FCA' && tmOrderBaseDataBase.inco_term != 'FOB' && tmOrderBaseDataBase.inco_term != 'FAS') {
      //基础订单[{0}]的目的港不能为空
      var args=[tmOrderBaseDataBase.order_base_no]
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoDestPort", args, "默认内容");
    }
  }

  //1.10、车型厢型
  /*if (!_isNullOrEmpty(tmOrderBaseDataBase.equipment_group)) {
    var equipment_check_list = common.arrayList();
    if (!check_map.equipment) {
      check_map.equipment = $.queryService.select("md_equipment_box_query").findAll();
    }
    equipment_check_list = check_map.equipment;
    var check_equipment = true;
    for (var i = 0; i < equipment_check_list.length; i++) {
      if (equipment_check_list[i].code == tmOrderBaseDataBase.equipment_group) {
        check_equipment = false;
        break;
      }
    }
    if (check_equipment) {
      throw '箱型填写错误'
    }
  }else {
    throw '箱型不能为空'
  }*/

  //1.11、报价形式----去除校验
  // if (!common.isNullOrEmpty(ob.quotation_form)) {
  //   if (returnSeaQuotatationFormValue(ob.quotation_form,ob.inco_term_gid) == 'wrong'){
  //     throw '报价形式填写错误'
  //   }
  // }

  //1.12、多式联运----去除数据有效性校验？
  // else {
  //   var multimodal_transport_check_list = common.arrayList();
  //   if (!check_map.multimodal_transport) {
  //     check_map.multimodal_transport = $.queryService.select("choice").eq("category","multimodal_transport").findAll();
  //   }
  //   multimodal_transport_check_list = check_map.multimodal_transport;
  //   var check_multimodal_transport = true;
  //   for (var i = 0; i < multimodal_transport_check_list.length; i++) {
  //     if (multimodal_transport_check_list[i].value == ob.multimodal_transport) {
  //       check_multimodal_transport = false;
  //       break;
  //     }
  //   }
  //   if (check_multimodal_transport) {
  //     throw 'MODE(多式联运)填写错误'
  //   }
  // }


  //2、基础订单明细校验
  for (var k = 0; k < tmOrderBaseLines.length; k++) {
    //2.0、数据有效性校验
    if(tmOrderBaseLines[k].scp_deleted=="Y"){
      throw "基础订单明细：["+tmOrderBaseLines[k].order_base_line_no+"]已有删除标识,不能发放"
    }
    if (common.isNullOrEmpty(tmOrderBaseLines[k].unreleased_qty)) {
      throw '基础订单明细：['+ tmOrderBaseLines[k].order_base_line_no +']未填写发放数量';
    }else if (tmOrderBaseLines[k].unreleased_qty <= 0) {
      throw '基础订单明细：['+ tmOrderBaseLines[k].order_base_line_no +']填写的发放数量不能小于或等于0';
    }
    var tmOrderBaseDataBaseLineCheck = $.queryService.select("tm_order_base_line").eq("id",tmOrderBaseLines[k].id).find();
    if (common.isNullOrEmptyNew(tmOrderBaseDataBaseLineCheck) || tmOrderBaseDataBaseLineCheck.version != tmOrderBaseLines[k].version) {
      throw '基础订单明细['+ tmOrderBaseLines[k].order_base_line_no +']已被他人更新，请刷新后重试'
    }
    //2.1、货品校验----去除数据有效性校验
    if(tmOrderBaseDataBase.data_source!="BPM"){
       if (common.isNullOrEmpty(tmOrderBaseLines[k].product_id) || common.isNullOrEmpty(tmOrderBaseLines[k].product_code)) {
           throw '基础订单明细产品不能为空'
        }
    }

    // else {
    //   var type_check_list = common.arrayList();
    //   if (!check_map.module_type) {
    //     var sql = "select packaged_item_gid,packaged_item_xid from packaged_item group by packaged_item_gid,packaged_item_xid";
    //     check_map.module_type = $.queryService.jdbcTemplate.queryForList(sql);
    //   }
    //   type_check_list = check_map.module_type;
    //   var check_type = true;
    //   for (var j = 0; j < type_check_list.length; j++) {
    //     if (type_check_list[j].packaged_item_xid == obl[i].type) {
    //       check_type = false;
    //       break;
    //     }
    //   }
    //   if (check_type) {
    //     throw '基础订单产品填写错误'
    //   }
    // }

    //2.2、组件无柜号不能发放
    if (tmOrderBaseDataBase.order_type.indexOf("组件") >= 0) {
      if (_isNullOrEmpty(tmOrderBaseLines[k].product_type)) {
        //2.2.1、基础订单明细上无组件货物类型标识
        var product_type = '';
        if (!type_check_map.get(tmOrderBaseLines[k].product_id)) {
          var zjlj_list= $.queryService.select("md_product").eq("id",tmOrderBaseLines[k].product_id).findAll("type","category1")
          if (zjlj_list.length && zjlj_list[0].category1.indexOf("组件") >= 0){
            type_check_map.put(tmOrderBaseLines[k].product_id,"组件");
            product_type = "组件"; //产品-产品类型
          }else{
            type_check_map.put(tmOrderBaseLines[k].product_id,"料件");
            product_type = "料件"; //产品-产品类型
          }
        }else {
          product_type = type_check_map.get(tmOrderBaseLines[k].product_id); //产品-产品类型
        }

        if (product_type == "组件" && _isNullOrEmpty(tmOrderBaseLines[k].lot_no)) {
          //基础订单[{0}]的产品[{1}]无柜号，不能发放
          var args=[tmOrderBaseDataBase.order_base_no,tmOrderBaseLines[k].product_code]
          throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoLotNo", args, "默认内容");
        }
      }else {
        //2.2.2、基础订单明细上有组件货物类型标识
        if (tmOrderBaseLines[k].product_type.indexOf("组件")>=0 && _isNullOrEmpty(tmOrderBaseLines[k].lot_no)) {
          //基础订单[{0}]的产品[{1}]无柜号，不能发放
          var args=[tmOrderBaseDataBase.order_base_no,tmOrderBaseLines[k].product_code]
          throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoLotNo", args, "默认内容");
        }
      }
    }

    //250918 gaoyang 去除账套非空校验
    // //2.3、结算公司(账套)校验
    if (common.isNullOrEmpty(tmOrderBaseLines[k].new_ac_set)) {
         throw '账套不能为空'
    }
    /*if (tmOrderBaseLines[0].ac_set != tmOrderBaseLines[k].ac_set) {
      throw '勾选的明细数据中结算公司不一致，不能合并发放'
    }*/
    if (common.isNullOrEmpty(tmOrderBaseLines[k].net_weight) || tmOrderBaseLines[k].net_weight<=0) {
          //'重量不能为空'
          throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkTmOrderBaseLineNoweight");
    }
    if (common.isNullOrEmpty(tmOrderBaseLines[k].gd_no)) {
          throw '关单号不能为空'
    }
    // else {
    //   if (tmOrderBaseLines[k].ac_set != 'TCZ[N]' && tmOrderBaseLines[k].ac_set != 'TST[N]') {
    //     var clearing_company_check_list = common.arrayList();
    //     if (!check_map.clearing_company) {
    //       var sql = "select code from tri_erp_id where code is not null group by code";
    //       check_map.clearing_company = $.queryService.jdbcTemplate.queryForList(sql);
    //     }
    //     clearing_company_check_list = check_map.clearing_company;
    //     var check_clearing_company = true;
    //     for (var j = 0; j < clearing_company_check_list.length; j++) {
    //       if (clearing_company_check_list[j].code == tmOrderBaseLines[k].ac_set) {
    //         check_clearing_company = false;
    //         break;
    //       }
    //     }
    //     if (check_clearing_company) {
    //       throw '结算公司填写错误'
    //     }
    //   }
    // }

    //2.4、始发地/目的地/起运港/目的港----去除有效性校验？
    if (common.isNullOrEmpty(tmOrderBaseLines[k].source_location_id)) {
      //'始发地不能为空'
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkTmOrderBaseLineNoSourceLoc");
    }
    // if(common.is_field_exist($,tmOrderBaseLines[k].source_location_gid,"始发地")){
    //   throw '始发地'+tmOrderBaseLines[k].source_location_gid+'不存在或已停用'
    // }
    if (common.isNullOrEmpty(tmOrderBaseLines[k].dest_location_id)) {
      //'目的地不能为空'
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkTmOrderBaseLineNoDestLoc");
    }
    // if(common.is_field_exist($,tmOrderBaseLines[k].dest_location_gid,"目的地")){
    //   throw '目的地'+tmOrderBaseLines[k].dest_location_gid+'不存在'
    // }

    //2.5、国际订单-校验：国际料件-非空运, 非陆运fob业务, dest_location在tri_md_base_data中需要有维护内部结算公司信息
    if (tmOrderBaseDataBase.order_release_type == '国际料件' && tmOrderBaseDataBase.transport_mode != '3' && (tmOrderBaseDataBase.transport_mode != '1' || tmOrderBaseDataBase.inco_term_gid != 'FOB')) {
      var check_sql1 = "SELECT COUNT(*) as countt FROM TRI_BASEMODEL T WHERE T.QUERY_TYPE = 'DEST_LOC_TO_CLEARING_COMPANY_INTERNAL' AND T.SOU1 = glog_util.remove_domain('"+ tmOrderBaseLines[k].dest_location_id +"')";
      var check_list1 = $.jdbcTemplate.queryForList(check_sql1);
      if (check_list1.size() > 0 && check_list1[0].countt != 1) {
        throw 'DEST_LOCATION: '+ tmOrderBaseLines[k].dest_location_id +' not exists internal clearing company info';
        var args=[tmOrderBaseLines[k].dest_location_name]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoLotNo", args, "默认内容");
      }
    }
  }

  //3、匹配成本中心
  // 根据销售区域或EFLOW号，找到对应的成本中心
  var cost_center = '';
  var sales_area_check_list = common.arrayList();
  if (!check_map.sales_area) {
        var sql = "select sou1,sou2,des from tri_md_base_data where query_type='SALE_ZONE_TO_COST_CENTER' and sou1 is not null group by sou1,sou2,des order by sou2";
        check_map.sales_area = $.queryService.jdbcTemplate.queryForList(sql);
  }
  sales_area_check_list = check_map.sales_area;
  var check_sales_area_to_center = true;
  for (var k = 0; k < sales_area_check_list.length; k++) {
      if (sales_area_check_list[k].sou1 == tmOrderBaseDataBase.sales_area) {
           if (common.isNullOrEmpty(sales_area_check_list[k].sou2)) {
               check_sales_area_to_center = false;
               cost_center = sales_area_check_list[k].des;
           }else {
               if (sales_area_check_list[k].sou2 == tmOrderBaseDataBase.channel) {
                    // sou2不为空时
                    check_sales_area_to_center = false;
                    cost_center = sales_area_check_list[k].des;
                    break;
               }
           }
      }
  }

  // if (!common.isNullOrEmpty(tmOrderBaseDataBase.cost_center) && !common.isNullOrEmpty(cost_center)) {
  //   if (tmOrderBaseDataBase.cost_center != cost_center) {
  //     throw '基础订单['+ tmOrderBaseDataBase.order_base_no +']填写的成本中心['+ tmOrderBaseDataBase.cost_center +']，同销售区域匹配到的成本中心['+ cost_center +']，不一致，请先调整更新基础订单的成本中心信息'
  //   }
  // }
  var returnMap = common.hashMap()
  returnMap.put("cost_center",cost_center)
  returnMap.put("booking_no_str",booking_no_str)
  return returnMap;
}
// 创建运输订单头及明细-国际
function createTmCmbuOrderRelease($,tmOrderBaseDataBase,cost_center,lines,booking_no_str,is_rate_bs_flag,check_map) {
  var order_release_no = $.businessNumberService.generateByCode("order_release_no");
  var execute_bu = tmOrderBaseDataBase.execute_bu;
  var line0 = lines[0];
  var order_release_map = common.hashMap();
  order_release_map.put("order_no",order_release_no);//运输订单号
  order_release_map.put("is_rate_bs",is_rate_bs_flag);//是否按票计费单据标识
  order_release_map.put("data_source",tmOrderBaseDataBase.data_source);//数据来源-直接取基础订单来源
  order_release_map.put("execute_bu",tmOrderBaseDataBase.execute_bu);//执行BU
  order_release_map.put("order_base_id",tmOrderBaseDataBase.id);//基础订单ID
  order_release_map.put("order_base_no",tmOrderBaseDataBase.order_base_no);//基础订单号
  order_release_map.put("order_type",tmOrderBaseDataBase.order_type);//订单类型
  order_release_map.put("business_type",tmOrderBaseDataBase.business_type);//业务类型
  order_release_map.put("channel",tmOrderBaseDataBase.channel);//销售类型
  order_release_map.put("project_id",tmOrderBaseDataBase.project_id);//项目ID
  order_release_map.put("project_code",tmOrderBaseDataBase.project_code);//项目code
  order_release_map.put("project_name",tmOrderBaseDataBase.project_name);//项目name
  order_release_map.put("quarter",tmOrderBaseDataBase.rr_quarter);//销售确认季度
  order_release_map.put("sales_area",tmOrderBaseDataBase.sales_area);//销售区域
  order_release_map.put("region",tmOrderBaseDataBase.region);//实际发货区域
  order_release_map.put("salesman_responsible_area",tmOrderBaseDataBase.salesman_responsible_area);//销售员负责区域
  order_release_map.put("saler",tmOrderBaseDataBase.saler);//销售员
  order_release_map.put("gpi",tmOrderBaseDataBase.pi_number);//GPINO
  order_release_map.put("pi_no",tmOrderBaseDataBase.opi_number);//OPINO
  order_release_map.put("sub_pi",tmOrderBaseDataBase.sub_pi);//SUBPINO
  order_release_map.put("order_remark",line0.remark);//订单备注
  order_release_map.put("clearing_company",line0.ac_set);//账套/结算公司
  order_release_map.put("cost_center",_isNullOrEmpty(tmOrderBaseDataBase.cost_center) ? cost_center : tmOrderBaseDataBase.cost_center);//成本中心
  order_release_map.put("cost_center_attribute",tmOrderBaseDataBase.cost_center_attribute);//成本中心属性
  order_release_map.put("eflow",tmOrderBaseDataBase.eflow);//eflow号
  order_release_map.put("customer_id",tmOrderBaseDataBase.customer_id);//客户ID
  order_release_map.put("customer_name",tmOrderBaseDataBase.customer);//客户name
  order_release_map.put("po",tmOrderBaseDataBase.po_no);//po
  order_release_map.put("so",tmOrderBaseDataBase.so);//so--缺失?
  // order_release_map.put("bonded_area",tmOrderBaseDataBase.bonded_area);//保税区
  order_release_map.put("sales_path",line0.sales_path);//销售路径
  if(tmOrderBaseDataBase.execute_bu=='ESBU'){
      order_release_map.put("sales_path",tmOrderBaseDataBase.sales_path);//销售路径
  }
  order_release_map.put("consignee_name",(_isNullOrEmpty(tmOrderBaseDataBase.consignee_name) ? (_isNullOrEmpty(tmOrderBaseDataBase.customer) ? null : tmOrderBaseDataBase.customer) : tmOrderBaseDataBase.consignee_name));//收货人信息
  order_release_map.put("inco_term",line0.inco_term);//贸易条款
    if(tmOrderBaseDataBase.execute_bu=='ESBU'){
        order_release_map.put("inco_term",tmOrderBaseDataBase.inco_term);//贸易条款
    }
  order_release_map.put("customer_inco_term",line0.customer_inco_term);//客户贸易条款
  order_release_map.put("log_work_group",tmOrderBaseDataBase.log_work_group);//物流工作组
  order_release_map.put("cms_work_group",tmOrderBaseDataBase.cms_work_group);//关务工作组
  order_release_map.put("source_location_id",line0.source_location_id);//起运地ID
  order_release_map.put("source_location_name",line0.source_location_name);//提货地名称
  // order_release_map.put("source_location_type",line0.source_location_type);//提货地类型
  order_release_map.put("source_location_postal",line0.source_location_postal);//提货地邮编
  order_release_map.put("source_location_country",line0.source_location_country);//提货地国家
  order_release_map.put("source_location_country_code",line0.source_location_country_code);//提货地国家代码
  order_release_map.put("source_location_province",line0.source_location_province);//提货地省份
  order_release_map.put("source_location_province_code",line0.source_location_province_code);//提货地省份代码
  order_release_map.put("source_location_city",line0.source_location_city);//提货地城市
  order_release_map.put("source_location_city_code",line0.source_location_city_code);//提货地城市代码
  order_release_map.put("source_location_district",line0.source_location_district);//提货地区县
  order_release_map.put("source_location_district_code",line0.source_location_district_code);//提货地区县代码
  order_release_map.put("source_location_description",line0.source_destination);//提货地详细地址
  order_release_map.put("source_location_contact_id",line0.source_contact_id);//提货地联系人ID
  var contacts_list=$.queryService.select("md_location_with_contact_query").eq("id",line0.source_location_id).findAll()
  if(contacts_list.size()>0){
      order_release_map.put("source_location_contact",contacts_list[0].contact__name);//提货地联系人
      order_release_map.put("source_location_contact_phone",contacts_list[0].contact__phone);//提货地联系人电话
      order_release_map.put("source_location_name",contacts_list[0].name);//提货地名称
      order_release_map.put("source_location_postal",contacts_list[0].postal_code);//提货地邮编
      order_release_map.put("source_location_country",contacts_list[0].country);//提货地邮编
      order_release_map.put("source_location_country_code",contacts_list[0].country_code);//提货地国家代码
      order_release_map.put("source_location_province",contacts_list[0].province);//提货地省份
      order_release_map.put("source_location_province_code",contacts_list[0].province_code);//提货地省份代码
      order_release_map.put("source_location_city",contacts_list[0].city);//提货地城市
      order_release_map.put("source_location_city_code",contacts_list[0].city_code);//提货地城市代码
      order_release_map.put("source_location_district",contacts_list[0].district);//提货地区县
      order_release_map.put("source_location_district_code",contacts_list[0].district_code);//提货地区县代码
      order_release_map.put("source_location_description",contacts_list[0].description);//提货地详细地址

  }
  order_release_map.put("dest_location_id",line0.dest_location_id);//收货地点(目的地)ID
  order_release_map.put("dest_location_name",line0.dest_location_name);//收货地点(目的地)名称
  // order_release_map.put("dest_location_type",line0.dest_location_type);//收货地类型
  order_release_map.put("dest_location_postal",line0.dest_location_postal);//收货地点(目的地)邮编
  order_release_map.put("dest_location_country",line0.dest_location_country);//收货地点(目的地)国家
  order_release_map.put("dest_location_country_code",line0.dest_location_country_code);//收货地点(目的地)国家代码
  order_release_map.put("dest_location_province",line0.dest_location_province);//收货地点(目的地)省份
  order_release_map.put("dest_location_province_code",line0.dest_location_province_code);//收货地点(目的地)省份代码
  order_release_map.put("dest_location_city",line0.dest_location_city);//收货地点(目的地)城市
  order_release_map.put("dest_location_city_code",line0.dest_location_city_code);//收货地点(目的地)城市代码
  order_release_map.put("dest_location_district",line0.dest_location_district);//收货地点(目的地)区县
  order_release_map.put("dest_location_district_code",line0.dest_location_district_code);//收货地点(目的地)区县代码
  order_release_map.put("dest_location_description",line0.dest_location_detail);//收货地点(目的地)详细地址
  order_release_map.put("dest_location_contact_id",line0.dest_contact_id);//收货地点(目的地)联系人ID
  contacts_list=$.queryService.select("md_location_with_contact_query").eq("id",line0.dest_location_id).findAll()
  if(contacts_list.size()>0){
        order_release_map.put("dest_location_contact",contacts_list[0].contact__name);//提货地联系人
        order_release_map.put("dest_location_contact_phone",contacts_list[0].contact__phone);//提货地联系人电话
        order_release_map.put("dest_location_name",contacts_list[0].name);//提货地名称
        order_release_map.put("dest_location_postal",contacts_list[0].postal_code);//提货地邮编
        order_release_map.put("dest_location_country",contacts_list[0].country);//提货地邮编
        order_release_map.put("dest_location_country_code",contacts_list[0].country_code);//提货地国家代码
        order_release_map.put("dest_location_province",contacts_list[0].province);//提货地省份
        order_release_map.put("dest_location_province_code",contacts_list[0].province_code);//提货地省份代码
        order_release_map.put("dest_location_city",contacts_list[0].city);//提货地城市
        order_release_map.put("dest_location_city_code",contacts_list[0].city_code);//提货地城市代码
        order_release_map.put("dest_location_district",contacts_list[0].district);//提货地区县
        order_release_map.put("dest_location_district_code",contacts_list[0].district_code);//提货地区县代码
        order_release_map.put("dest_location_description",contacts_list[0].description);//提货地详细地址
  }
  order_release_map.put("port_of_source_location_id",tmOrderBaseDataBase.port_of_source_location_id);//起运港ID
  order_release_map.put("port_of_source_location_name",tmOrderBaseDataBase.port_of_source_location_name);//起运港
  order_release_map.put("port_of_dest_location_id",tmOrderBaseDataBase.port_of_dest_location_id);//目的港ID
  order_release_map.put("port_of_dest_location_name",tmOrderBaseDataBase.port_of_dest_location_name);//目的港
  contacts_list=$.queryService.select("md_location_with_contact_query").eq("id",tmOrderBaseDataBase.port_of_dest_location_id).findAll("route")
  if(contacts_list.size()>0){
      order_release_map.put("route",contacts_list[0].route);//线路
  }
  order_release_map.put("f_pol_id",tmOrderBaseDataBase.f_pol_id);//驳船起运港ID
  order_release_map.put("f_pol",tmOrderBaseDataBase.f_pol);//驳船起运港
  order_release_map.put("f_pod_id",tmOrderBaseDataBase.f_pod_id);//驳船目的港ID
  order_release_map.put("f_pod",tmOrderBaseDataBase.f_pod);//驳船目的港
  order_release_map.put("m_pol",tmOrderBaseDataBase.m_pol);//MPOL
  order_release_map.put("multimodal_transport",tmOrderBaseDataBase.multimodal_transport);//多式联运
  order_release_map.put("transifer_location_id",tmOrderBaseDataBase.transifer_location_id);//多式联运中转地ID
  order_release_map.put("transifer_location",tmOrderBaseDataBase.transifer_location);//多式联运中转地
  order_release_map.put("shipowner_id",tmOrderBaseDataBase.shipowner_id);//船公司ID
  order_release_map.put("shipowner",tmOrderBaseDataBase.shipowner);//船公司
  order_release_map.put("carrier_id",tmOrderBaseDataBase.carrier_id);//承运商ID
  order_release_map.put("carrier",tmOrderBaseDataBase.carrier);//承运商
  order_release_map.put("transport_mode",tmOrderBaseDataBase.transport_mode);//运输方式
  // order_release_map.put("equipment_id",tmOrderBaseDataBase.equipment_id);//运输工具ID
  // order_release_map.put("equipment",tmOrderBaseDataBase.equipment_group);//运输工具
  order_release_map.put("bl_no",_isNullOrEmpty(tmOrderBaseDataBase.bl_no) ? booking_no_str : tmOrderBaseDataBase.bl_no);//提单/托书号
  order_release_map.put("booking_no",_isNullOrEmpty(tmOrderBaseDataBase.booking_no) ? booking_no_str : tmOrderBaseDataBase.booking_no);//订舱号
  order_release_map.put("entry_ship_no",tmOrderBaseDataBase.entry_ship_no);//进仓编号
  order_release_map.put("carrier_no",tmOrderBaseDataBase.carrier_no);//代理单号
  order_release_map.put("ams_no",tmOrderBaseDataBase.ams_no);//AMS单号
  order_release_map.put("hbl",tmOrderBaseDataBase.hbl);//hbl
  order_release_map.put("mbl",tmOrderBaseDataBase.mbl);//mbl
  order_release_map.put("early_pickup_date",tmOrderBaseDataBase.early_pickup_date);//预计提货日期
  order_release_map.put("estimated_delivery_date",tmOrderBaseDataBase.estimated_delivery_time);//预计到达日期
  // order_release_map.put("driver_id",tmOrderBaseDataBase.driver_id);//司机ID
  // order_release_map.put("driver_name",tmOrderBaseDataBase.driver_name);//司机姓名
  // order_release_map.put("driver_phone",tmOrderBaseDataBase.driver_phone);//司机手机
  // order_release_map.put("truck_id",tmOrderBaseDataBase.truck_id);//车辆ID
  // order_release_map.put("truck_no",tmOrderBaseDataBase.truck_no);//车牌号
  order_release_map.put("m_vsl_voy",tmOrderBaseDataBase.m_vsl_voy);//船名船次
  order_release_map.put("ship_name",tmOrderBaseDataBase.ship_name);//母船船名
  order_release_map.put("voyage_number",tmOrderBaseDataBase.voyage_number);//母船船次
  order_release_map.put("f_vsl_voy",tmOrderBaseDataBase.f_vsl_voy);//驳船船名船次
  //order_release_map.put("route",tmOrderBaseDataBase.route);//航线
  order_release_map.put("require_etd",tmOrderBaseDataBase.require_etd);//要求ETD
  order_release_map.put("require_eta",tmOrderBaseDataBase.require_eta);//要求ETA
  order_release_map.put("destination_port_free_date",tmOrderBaseDataBase.destination_port_free_date);//目的港免箱期
  order_release_map.put("destination_port_free_date2",tmOrderBaseDataBase.destination_port_free_date2);//目的港免堆期
  order_release_map.put("supplier_id",tmOrderBaseDataBase.supplier_id);//产品供应商ID
  order_release_map.put("supplier_name",tmOrderBaseDataBase.supplier_name);//产品供应商简称
  order_release_map.put("supplier_full_name",tmOrderBaseDataBase.supplier_full_name);//产品供应商全称
  order_release_map.put("delivery_time",tmOrderBaseDataBase.delivery_time);//货好日期
  order_release_map.put("arrange_date",tmOrderBaseDataBase.arrange_date);//放货日期
  order_release_map.put("plan_arrange_date",tmOrderBaseDataBase.plan_arrange_date);//计划放货日期
  order_release_map.put("required_delivery_date",line0.required_delivery_date);//要求交货日期
  order_release_map.put("first_eta",tmOrderBaseDataBase.require_eta);//原始eta
  // order_release_map.put("product_id",tmOrderBaseDataBase.product_id);//货品ID
  // order_release_map.put("product_code",tmOrderBaseDataBase.product_code);//货品code
  // order_release_map.put("product_name",tmOrderBaseDataBase.product_name);//货品name
  // order_release_map.put("category1",tmOrderBaseDataBase.category1);//货品大类1
  // order_release_map.put("category2",tmOrderBaseDataBase.category2);//货品大类2
  // order_release_map.put("category3",tmOrderBaseDataBase.category3);//货品大类3
  // order_release_map.put("category4",tmOrderBaseDataBase.category4);//货品大类4

  // order_release_map.put("qty",tmOrderBaseDataBase.qty);//总数量(片数)
  // order_release_map.put("weight",tmOrderBaseDataBase.weight);//总重量
  // order_release_map.put("volume",tmOrderBaseDataBase.volume);//总体积
  // order_release_map.put("power",tmOrderBaseDataBase.power);//总功率
  // order_release_map.put("total_mw",tmOrderBaseDataBase.total_mw);//总兆瓦
  // order_release_map.put("ctr",tmOrderBaseDataBase.ctr);//CTR
  // order_release_map.put("pallets",tmOrderBaseDataBase.pallets);//总托数

  order_release_map.put("confirm_status",tmOrderBaseDataBase.confirm_status);//确认状态
  order_release_map.put("dispatch_status",tmOrderBaseDataBase.dispatch_status);//调度状态
  order_release_map.put("quotation_form",tmOrderBaseDataBase.quotation_form);//报价方式
  order_release_map.put("budget_number",tmOrderBaseDataBase.budget_number);//预算号
  order_release_map.put("tc_carrier_id",tmOrderBaseDataBase.tc_carrier_id);//拖车段承运商ID-支架
  order_release_map.put("tc_carrier",tmOrderBaseDataBase.tc_carrier);//拖车段承运商-支架

  order_release_map.put("goods_info",tmOrderBaseDataBase.goods_info);//货物信息-支架

  order_release_map.put("weight_per_pallets",tmOrderBaseDataBase.weight_per_pallets);//单拖重量-支架
  order_release_map.put("volume_per_pallets",tmOrderBaseDataBase.volume_per_pallets);//单拖体积-支架
  order_release_map.put("lwh_per_pallets",tmOrderBaseDataBase.lwh_per_pallets);//单拖长宽高-支架
  order_release_map.put("vehicle_demand",tmOrderBaseDataBase.vehicle_demand);//车辆需求数-支架
  order_release_map.put("project_manager",tmOrderBaseDataBase.project_manager);//项目经理
  order_release_map.put("country_code",tmOrderBaseDataBase.country_code);//国家代码？-支架
  order_release_map.put("country_name",tmOrderBaseDataBase.country_name);//国家名称？-支架
  order_release_map.put("m_etd",tmOrderBaseDataBase.etd);//母船预计开船时间
  order_release_map.put("m_eta",tmOrderBaseDataBase.eta);//母船预计到港时间
  order_release_map.put("f_etd",tmOrderBaseDataBase.f_etd);//驳船预计开船时间
  order_release_map.put("f_eta",tmOrderBaseDataBase.f_eta);//驳船预计到港时间
  //250422 gaoyang 国际业务车型箱型取箱型箱量
  // order_release_map.put("equipment",tmOrderBaseDataBase.equipment_group);//车型箱型带入
  // order_release_map.put("equipment_id",tmOrderBaseDataBase.equipment_id);//车型箱型带入
  var boxLineCheckDataMap = check_map.box_line;
  logmsg("=============boxLineCheckDataMap===========" + boxLineCheckDataMap);
  if (boxLineCheckDataMap) {
    if (!common.isNullOrEmpty(boxLineCheckDataMap.get(tmOrderBaseDataBase.id))) {
      order_release_map.put("equipment",boxLineCheckDataMap.get(tmOrderBaseDataBase.id).equipment);//车型箱型带入
      order_release_map.put("equipment_id",boxLineCheckDataMap.get(tmOrderBaseDataBase.id).equipment_id);//车型箱型带入
    }
  }

  order_release_map.put("or_generate_source","ob");//运输订单生成来源
  order_release_map.put("is_old_system",tmOrderBaseDataBase.is_old_system);//是否来源老系统标识
  // order_release_map.put("support_line",tmOrderBaseDataBase.support_line);//线路-弃用
  $.queryService.insert("tm_order_release",order_release_map);
  if(tmOrderBaseDataBase.order_type.indexOf("国际")>=0){
      common.set_rate_bs($,tmOrderBaseDataBase.order_base_no)
  }
  var total_qty = 0;
  var total_pallets = 0;
  var total_w = 0;
  var total_free_qty_count = 0;
  for (var k = 0; k < lines.length; k++) {
    var line = lines[k]
    var order_release_line_map = common.hashMap();
    var order_line_no = order_release_map.order_no + '-' + common.PrefixInteger((k+1),5);
    order_release_line_map.put("order_line_no",order_line_no);//运输订单行号
    order_release_line_map.put("order_release_id",order_release_map.id);//运输订单ID
    order_release_line_map.put("order_no",order_release_map.order_no);//运输订单号
    order_release_line_map.put("data_source",line.data_source);//数据来源
    order_release_line_map.put("execute_bu",line.execute_bu);//执行BU
    order_release_line_map.put("order_base_id",order_release_map.order_base_id);//基础订单ID
    order_release_line_map.put("order_base_no",order_release_map.order_base_no);//基础订单号
    order_release_line_map.put("order_base_line_id",line.id);//基础订单行ID
    order_release_line_map.put("order_base_line_no",line.order_base_line_no);//基础订单行号
    order_release_line_map.put("shipping_advice_id",line.shipping_advice_id);//发货通知ID
    order_release_line_map.put("shipping_advice_refer_id",line.shipping_advice_refer_id);//发货通知行号
    order_release_line_map.put("shipping_advice_no",line.shipping_advice_no);//发货通知单号
    order_release_line_map.put("shipping_advice_line_id",line.shipping_advice_line_id);//发货通知行ID
    order_release_line_map.put("shipping_advice_line_no",line.shipping_advice_line_no);//发货通知行号
    order_release_line_map.put("product_id",line.product_id);//货品ID
    order_release_line_map.put("product_code",line.product_code);//货品code
    order_release_line_map.put("product_name",line.product_name);//货品name
    order_release_line_map.put("category1",line.category1);//货品大类1
    order_release_line_map.put("category2",line.category2);//货品大类2
    order_release_line_map.put("category3",line.category3);//货品大类3
    order_release_line_map.put("category4",line.category4);//货品大类4
    order_release_line_map.put("product_type",line.product_type);//货品类型
    order_release_line_map.put("source_location_id",line.source_location_id);//提货地ID
    order_release_line_map.put("source_location_name",line.source_location_name);//提货地名称--缺失
    order_release_line_map.put("source_location_type",line.source_location_type);//提货地属性--缺失
    order_release_line_map.put("reservoir_area_id",line.reservoir_area_id);//库区ID
    order_release_line_map.put("reservoir_area_code",line.reservoir_area_code);//库区编码
    order_release_line_map.put("reservoir_area",line.reservoir_area);//库区名称
    order_release_line_map.put("warehouse_id",line.warehouse_id);//仓库ID
    order_release_line_map.put("warehouse_name",line.warehouse_name);//仓库名称
    order_release_line_map.put("warehouse_code",line.warehouse_refer_code);//仓库编码？
    order_release_line_map.put("lot_no",line.lot_no);//lotNo
    order_release_line_map.put("net_weight",line.net_weight);//毛重
    order_release_line_map.put("gd_no",line.gd_no);//关单号
    order_release_line_map.put("volume",line.volume);//体积
    order_release_line_map.put("quantity",line.quantity);//件数
    order_release_line_map.put("gpi",line.gpi_no);//GPI
    order_release_line_map.put("sales_route",line.sales_route);//销售路径
    order_release_line_map.put("out_bond_inco_term",line.out_bond_inco_term);//出口贸易条款
    order_release_line_map.put("customer_inco_term",line.customer_inco_term);//客户贸易条款
    order_release_line_map.put("out_bond_ac_set",line.out_bond_ac_set);//出口工厂

    //免费片数处理
    if (((line.unreleased_qty + line.released_qty) == line.qty) && !_isNullOrEmpty(line.free_qty) && line.free_qty > 0) {
      var check_is_free_qty_sql = "select count(1) as countt from tri_tm_order_release_line where is_free_qty = '1' and order_base_line_id = '"+ line.id +"'";
      logmsg("=================check_is_free_qty_sql================" + check_is_free_qty_sql);
      var check_is_free_qty_list = $.queryService.jdbcTemplate.queryForList(check_is_free_qty_sql);
      if (check_is_free_qty_list[0].countt <= 0) {
        order_release_line_map.put("free_qty",line.free_qty);//免费片数
        order_release_line_map.put("is_free_qty","1");//免费片数标记
        total_free_qty_count = total_free_qty_count + line.free_qty;//免费片数累加
      }else {
        order_release_line_map.put("free_qty",0);//免费片数
        order_release_line_map.put("is_free_qty","0");//免费片数标记
      }
    }else {
      order_release_line_map.put("free_qty",0);//免费片数
      order_release_line_map.put("is_free_qty","0");//免费片数标记
    }

    order_release_line_map.put("qty",line.unreleased_qty);//数量(片数)
    order_release_line_map.put("power",line.power);//单片功率(W)
    order_release_line_map.put("pallets",line.unreleased_pallets);//托数

    //总量计算
    total_qty = total_qty + line.unreleased_qty;
    line_total_w = line.unreleased_qty * line.power;
    order_release_line_map.put("total_power",line_total_w);//总功率
    total_w = total_w + line_total_w;
    total_pallets = total_pallets + line.unreleased_pallets
    order_release_line_map.put("volume",line.volume);//单个体积--缺失
    if (execute_bu == 'CMBU') {
      order_release_line_map.put("scp_weight",line.weight);//单个重量-total_weight?
    }else {
      order_release_line_map.put("weight",line.weight);//单个重量-total_weight?
    }
    order_release_line_map.put("length",line.length);//包装尺寸-长(mm)--缺失
    order_release_line_map.put("width",line.width);//包装尺寸-宽(mm)--缺失
    order_release_line_map.put("height",line.height);//包装尺寸-高(mm)--缺失
    order_release_line_map.put("volume_per_pallet",line.volume_per_pallet);//单托体积
    order_release_line_map.put("weight_per_pallet",line.weight_per_pallet);//单托重量
    $.queryService.insert("tm_order_release_line",order_release_line_map);
  }
  //更新订单头信息
  order_release_map.put("qty",total_qty);
  order_release_map.put("power",total_w);//总功率
  order_release_map.put("total_mw",(total_w/1000000).toFixed(4));//总兆瓦
  order_release_map.put("pallets",total_pallets);//总托数
  order_release_map.put("free_qty",total_free_qty_count);//总免费片数
  // order_release_map.put("ctr",total_free_qty_count);//CTR
  $.queryService.update("tm_order_release",order_release_map,"qty","power","total_mw","pallets","free_qty");
}

//基础订单-国际业务-按明细发放
actions.tmObSeaReleaseToOrByLines = function($,namespace, request, response) {
  //一、接收页面传来的数据
  // $.jdbcTemplate.update("call vpd.set_user('"+ $.userName  +"')")
  var rows = request.body.selectedRows;
  var linesData = request.body.aux.linesData;
  var selectAll = request.body.aux.selectAll;
  logmsg("=====tmObSeaReleaseToOrByLines-rows=====" + rows);
  logmsg("=====tmObSeaReleaseToOrByLines-selectAll=====" + selectAll);
  var check_map = common.hashMap();
  var type_check_map = common.hashMap();

  //250422 gaoyang 获取基础订单的箱型箱量信息
  var boxLineIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    boxLineIdList.add(rows[i].id)
  }
  var boxLineList = $.queryService.select("tm_box_volume_line").in("order_base_id", boxLineIdList).findAll();
  var boxLineByObIdMap = common.hashMap();

  //获取运输工具基础数据
  var equipmentDataList = $.queryService.select("md_equipment").findAll();
  var equipmentDataMap = common.hashMap();
  for (var i = 0; i < equipmentDataList.length; i++) {
    equipmentDataMap.put(equipmentDataList[i].code, equipmentDataList[i].id);
  }

  for (var i = 0; i < boxLineList.length; i++) {
    if (equipmentDataMap.get(boxLineList[i].container_mode)) {
      var map = common.hashMap();
      map.put("equipment_id", equipmentDataMap.get(boxLineList[i].container_mode));
      map.put("equipment", boxLineList[i].container_mode);
      boxLineByObIdMap.put(boxLineList[i].order_base_id, map)
    }
  }
  check_map.put("box_line", boxLineByObIdMap);


  // 二、按明细发放时，判断是否勾选明细数据行，否则全部发放，是则按勾选的明细数据发放
  logmsg("(linesData.size() <= 0 || selectAll)============" + (linesData.size() <= 0 || selectAll));
  if (linesData.size() <= 0 || selectAll) {
    //三、未勾选明细数据，或全选了明细数据，则基础订单全部发放
    for (var i = 0; i < rows.length; i++) {
      //循环基础订单，分别全量发放
      //3.0、版本号校验
      if (common.isNullOrEmptyNew(rows[i])) {
        //请勾选基础订单进行操作
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkTmOrderBaseIsNull", args, "默认内容");
      }
      var tmOrderBaseDataBase = $.queryService.select("tm_order_base").eq("id",rows[i].id).find();
      if (common.isNullOrEmptyNew(tmOrderBaseDataBase) || tmOrderBaseDataBase.version != rows[i].version) {
        //基础订单[{0}]已被他人更新，请刷新后重试
        var args=[tmOrderBaseDataBase.order_base_no]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBVersion", args, "默认内容");
      }
      //3.1、查询所有未发放完成的基础订单明细
      var tmOrderBaseLinesDataBase = $.queryService.select("tm_order_base_line").eq("order_base_id",rows[i].id).gt("unreleased_qty",0).ne("scp_deleted","Y").findAll();
      logmsg("tmOrderBaseDataBase============" + tmOrderBaseDataBase);
      logmsg("tmOrderBaseDataBase.execute_bu============" + tmOrderBaseDataBase.execute_bu);
      //3.2、区分BU处理
      if (tmOrderBaseDataBase.execute_bu == 'CMBU') {
        //3.2.1、校验数据
        var returnMap = common.tmObSeaCheckToReleaseCmbu($,tmOrderBaseDataBase,tmOrderBaseLinesDataBase,check_map,type_check_map);
        var cost_center = returnMap.get("cost_center");
        var booking_no_str = returnMap.get("booking_no_str");
        //3.2.2、构造头明细数据插表
        //3.2.2.1、检查是否已存在按票计费标记订单
        var is_rate_bs_flag = 1;
        var orCheckIsRate = $.queryService.select("tm_order_release").eq("is_rate_bs","1").eq("order_base_id",tmOrderBaseDataBase.id).findAll();
        if (orCheckIsRate != null && orCheckIsRate.size() > 0) {
          is_rate_bs_flag = 0;
        }
        //3.2.2.2、循环基础订单明细分别构造数据
        for (var k = 0; k < tmOrderBaseLinesDataBase.length; k++) {
          if (k > 0) {
            is_rate_bs_flag = 0;
          }
          if (tmOrderBaseLinesDataBase[k].unreleased_qty > 0) {
            //a、有发放数量的明细数据才参与发放
            var releaseLines = common.arrayList();
            releaseLines.add(tmOrderBaseLinesDataBase[k]);
            var order_release_id = createTmCmbuOrderRelease($,tmOrderBaseDataBase,cost_center,releaseLines,booking_no_str,is_rate_bs_flag,check_map)
          }
        }
      }else if (tmOrderBaseDataBase.execute_bu == 'TBU') {
        throw '暂不支持TBU数据发放'
      }else if (tmOrderBaseDataBase.execute_bu == 'MMBU') {
        throw '暂不支持MMBU数据发放'
      }else if (tmOrderBaseDataBase.execute_bu == 'ESBU') {
          var returnMap = common.tmObSeaCheckToReleaseESbu($,tmOrderBaseDataBase,tmOrderBaseLinesDataBase,check_map,type_check_map);
          var cost_center = returnMap.get("cost_center");
          var booking_no_str = ""
          //4.1.4、构造头明细数据插表
          //4.1.4.1、检查是否已存在按票计费标记订单
          var is_rate_bs_flag = 1;
          var orCheckIsRate = $.queryService.select("tm_order_release").eq("is_rate_bs","1").eq("order_base_id",tmOrderBaseDataBase.id).findAll();
          if (orCheckIsRate != null && orCheckIsRate.size() > 0) {
              is_rate_bs_flag = 0;
          }
          //4.1.4.2、循环基础订单明细分别构造数据
          for (var k = 0; k < tmOrderBaseLinesDataBase.length; k++) {
              if (k > 0) {
                  is_rate_bs_flag = 0;
              }
              if (tmOrderBaseLinesDataBase[k].unreleased_qty > 0) {
                  //a、有发放数量的明细数据才参与发放
                  var releaseLines = common.arrayList();
                  releaseLines.add(tmOrderBaseLinesDataBase[k]);
                  createTmCmbuOrderRelease($,tmOrderBaseDataBase,cost_center,releaseLines,booking_no_str,is_rate_bs_flag,check_map)
              }
          }
      }else {
        throw '暂不支持执行BU['+tmOrderBaseDataBase.execute_bu+']的数据发放'
      }
      //3.3、更新基础订单已发放数量、未发放数量及状态
      $.queryService.createUpdate("tm_order_base").eq("id",tmOrderBaseDataBase.id).set("released_qty",tmOrderBaseDataBase.qty).set("unreleased_qty",0).set("status","released").update();
      var update_line_sql = "update tri_tm_order_base_line set released_qty = qty,unreleased_qty = 0,released_pallets = pallets,unreleased_pallets = 0 where scp_deleted!='Y' and order_base_id = '"+ tmOrderBaseDataBase.id +"'";
      logmsg("===========update_line_sql===========" + update_line_sql);
      $.queryService.jdbcTemplate.update(update_line_sql);
    }
  }else {
    //四、勾选了部分明细数据，则将对应的明细全部发放
    //4.1、循环明细数据按基础订单分类，并记录头信息用于统一更新头状态
    var head_map = common.hashMap();  //用于记录头信息
    for (var i = 0; i < linesData.length; i++) {
      var order_base_id = linesData[i].order_base_id;
      //4.1.1、重新获取明细数据
      var tmOrderBaseLinesDataBase = $.queryService.select("tm_order_base_line").eq("id",linesData[i].id).findAll();
      if (!head_map[linesData[i].order_base_id]) {
        var tmOrderBaseDataBase = $.queryService.select("tm_order_base").eq("id",order_base_id).find();
        if (common.isNullOrEmptyNew(tmOrderBaseDataBase)) {
          //基础订单[{0}]已被他人更新，请刷新后重试
          var args=[tmOrderBaseDataBase.order_base_no]
          throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBVersion", args, "默认内容");
        }
        head_map.put(linesData[i].order_base_id,tmOrderBaseDataBase);
      }
      var tmOrderBaseDataBase = head_map[linesData[i].order_base_id];
      //4.1.2、分BU处理
      if (tmOrderBaseDataBase.execute_bu == 'CMBU') {
        //4.1.3、校验数据
        var returnMap = common.tmObSeaCheckToReleaseCmbu($,tmOrderBaseDataBase,tmOrderBaseLinesDataBase,check_map,type_check_map);
        var cost_center = returnMap.get("cost_center");
        var booking_no_str = returnMap.get("booking_no_str");
        //4.1.4、构造头明细数据插表
        //4.1.4.1、检查是否已存在按票计费标记订单
        var is_rate_bs_flag = 1;
        var orCheckIsRate = $.queryService.select("tm_order_release").eq("is_rate_bs","1").eq("order_base_id",tmOrderBaseDataBase.id).findAll();
        if (orCheckIsRate != null && orCheckIsRate.size() > 0) {
          is_rate_bs_flag = 0;
        }
        //4.1.4.2、循环基础订单明细分别构造数据
        for (var k = 0; k < tmOrderBaseLinesDataBase.length; k++) {
          if (k > 0) {
            is_rate_bs_flag = 0;
          }
          if (tmOrderBaseLinesDataBase[k].unreleased_qty > 0) {
            //a、有发放数量的明细数据才参与发放
            var releaseLines = common.arrayList();
            releaseLines.add(tmOrderBaseLinesDataBase[k]);
            var order_release_id = createTmCmbuOrderRelease($,tmOrderBaseDataBase,cost_center,releaseLines,booking_no_str,is_rate_bs_flag,check_map)
          }
        }
      }else if (tmOrderBaseDataBase.execute_bu == 'TBU') {
        throw '暂不支持TBU数据发放'
      }else if (tmOrderBaseDataBase.execute_bu == 'MMBU') {
        throw '暂不支持MMBU数据发放'
      }else if (tmOrderBaseDataBase.execute_bu == 'ESBU') {
          //4.1.3、校验数据
          var returnMap = common.tmObSeaCheckToReleaseESbu($,tmOrderBaseDataBase,tmOrderBaseLinesDataBase,check_map,type_check_map);
          var cost_center = returnMap.get("cost_center");
          var booking_no_str = returnMap.get("booking_no_str");
          //4.1.4、构造头明细数据插表
          //4.1.4.1、检查是否已存在按票计费标记订单
          var is_rate_bs_flag = 1;
          var orCheckIsRate = $.queryService.select("tm_order_release").eq("is_rate_bs","1").eq("order_base_id",tmOrderBaseDataBase.id).findAll();
          if (orCheckIsRate != null && orCheckIsRate.size() > 0) {
              is_rate_bs_flag = 0;
          }
          //4.1.4.2、循环基础订单明细分别构造数据
          for (var k = 0; k < tmOrderBaseLinesDataBase.length; k++) {
              if (k > 0) {
                  is_rate_bs_flag = 0;
              }
              if (tmOrderBaseLinesDataBase[k].unreleased_qty > 0) {
                  //a、有发放数量的明细数据才参与发放
                  var releaseLines = common.arrayList();
                  releaseLines.add(tmOrderBaseLinesDataBase[k]);
                  createTmCmbuOrderRelease($,tmOrderBaseDataBase,cost_center,releaseLines,booking_no_str,is_rate_bs_flag,check_map)
              }
          }
      }else {
        throw '暂不支持执行BU['+tmOrderBaseDataBase.execute_bu+']的数据发放'
      }
      //4.1.5、更新明细数据
      var update_line_sql = "update tri_tm_order_base_line set released_qty = qty,unreleased_qty = 0,released_pallets = pallets,unreleased_pallets = 0 where id = '"+ linesData[i].id +"' and scp_deleted != 'Y'";
      logmsg("===========update_line_sql===========" + update_line_sql);
      $.queryService.jdbcTemplate.update(update_line_sql);
    }
    //4.2、循环头信息分别处理状态
    for (var key in head_map) {
      var tmOrderBaseDataBase = head_map.get(key);
      var order_base_map = head_map.get(key);
      var check_sql = "select sum(released_qty) as released_sum,sum(unreleased_qty) as unreleased_sum,sum(QTY) as qty_sum from tri_tm_order_base_line where scp_deleted!='Y' and order_base_id = '"+ tmOrderBaseDataBase.id +"'";
      var check_list = $.queryService.jdbcTemplate.queryForList(check_sql);
      logmsg("=========check_list[0].qty_sum==========" + check_list[0].qty_sum);
      logmsg("=========check_list[0].unreleased_sum==========" + check_list[0].unreleased_sum);
      logmsg("=========check_list[0].unreleased_sum == 0==========" + (check_list[0].unreleased_sum == 0));
      logmsg("=========check_list[0].qty_sum > check_list[0].unreleased_sum==========" + (check_list[0].qty_sum > check_list[0].unreleased_sum));
      if (check_list[0].released_sum.toString() == check_list[0].qty_sum.toString()) {
        // 全部发放
        $.queryService.createUpdate("tm_order_base").eq("id",tmOrderBaseDataBase.id).set("released_qty",check_list[0].qty_sum).set("unreleased_qty",0).set("status","released").update();
      }else if (check_list[0].unreleased_sum.toString() == check_list[0].qty_sum.toString()) {
        // 未发放
        $.queryService.createUpdate("tm_order_base").eq("id",tmOrderBaseDataBase.id).set("released_qty",check_list[0].released_sum).set("unreleased_qty",check_list[0].unreleased_sum).set("status","new").update();
      }else {
        // 部分发放
        $.queryService.createUpdate("tm_order_base").eq("id",tmOrderBaseDataBase.id).set("released_qty",check_list[0].released_sum).set("unreleased_qty",check_list[0].unreleased_sum).set("status","partial_released").update();
      }
    }
  }
}

//基础订单-国际业务-按数量发放
actions.tmObSeaReleaseToOrByQty = function($,namespace, request, response) {
  //一、接收页面传来的数据
  // 1.1、获取数据
  var rows = request.body.selectedRows;
  var linesData = request.body.aux.linesData;
  var selectAll = request.body.aux.selectAll;
  logmsg("=====tmObSeaReleaseToOrByQty-rows=====" + rows);
  logmsg("=====tmObSeaReleaseToOrByQty-selectAll=====" + selectAll);
  logmsg("=====tmObSeaReleaseToOrByQty-linesData=====" + linesData);
  logmsg("=====tmObSeaReleaseToOrByQty-selectAll=====" + selectAll);
  var check_map = common.hashMap();
  var type_check_map = common.hashMap();
  var is_refnum = true;

  // 1.2、版本号校验
  if (rows == null || rows.size() <= 0 || rows.size() > 1) {
    throw '请勾选一条基础订单操作'
  }
  if (common.isNullOrEmptyNew(rows[0])) {
    //请勾选基础订单进行操作
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkTmOrderBaseIsNull", args, "默认内容");
  }
  var tmOrderBaseDataBase = $.queryService.select("tm_order_base").eq("id",rows[0].id).find();
  if (common.isNullOrEmptyNew(tmOrderBaseDataBase) || tmOrderBaseDataBase.version != rows[0].version) {
    //基础订单[{0}]已被他人更新，请刷新后重试
    var args=[tmOrderBaseDataBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBVersion", args, "默认内容");
  }

  //250422 gaoyang 获取基础订单的箱型箱量信息
  var boxLineIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    boxLineIdList.add(rows[i].id)
  }
  var boxLineList = $.queryService.select("tm_box_volume_line").in("order_base_id", boxLineIdList).findAll();
  var boxLineByObIdMap = common.hashMap();

  //获取运输工具基础数据
  var equipmentDataList = $.queryService.select("md_equipment").findAll();
  var equipmentDataMap = common.hashMap();
  for (var i = 0; i < equipmentDataList.length; i++) {
    equipmentDataMap.put(equipmentDataList[i].code, equipmentDataList[i].id);
  }

  for (var i = 0; i < boxLineList.length; i++) {
    if (equipmentDataMap.get(boxLineList[i].container_mode)) {
      var map = common.hashMap();
      map.put("equipment_id", equipmentDataMap.get(boxLineList[i].container_mode));
      map.put("equipment", boxLineList[i].container_mode);
      boxLineByObIdMap.put(boxLineList[i].order_base_id, map)
    }
  }
  check_map.put("box_line", boxLineByObIdMap);


  // 1.3、若勾选了全部明细，则重新获取明细数据
  if (selectAll) {
    var obl_id_list = common.arrayList();
    for (var i = 0; i < linesData.length; i++) {
      obl_id_list.add(linesData[i].id);
    }
    var linesDataOther = $.queryService.select("tm_order_base_line_query").eq("order_base_id",tmOrderBaseDataBase.id).notIn("id",obl_id_list).ne("scp_deleted","Y").gt("unreleased_qty",0).findAll();
    if (linesDataOther.length > 0) {
      linesData.addAll(linesDataOther);
    }
    logmsg("=====linesData.length=====2=====" + linesData.length);
  }

  // 1.4、校验是否勾选发货通知明细
  if (scpListIsNullOrEmpty(linesData)) {
    throw '请勾选基础订单明细数据进行发放';
  }
  // 1.5、校验明细数据及更新数量
  for (var k = 0; k < linesData.length; k++) {
    //1.5.1、数量
    var total_released_qty = parseInt(linesData[k].unreleased_qty.toString()) + (common.isNullOrEmpty(linesData[k].released_qty) ? 0 : parseInt(linesData[k].released_qty));
    var total_released_pallets = (common.isNullOrEmpty(linesData[k].unreleased_pallets) ? 0 : parseInt(linesData[k].unreleased_pallets.toString())) + (common.isNullOrEmpty(linesData[k].released_pallets) ? 0 : parseInt(linesData[k].released_pallets));
    if (total_released_qty > linesData[k].qty) {
      throw '基础订单明细：['+ linesData[k].order_base_line_no +']，填写的发放数量不能大于未发放数量';
    }else {
      // 更新已发放数量
      var last_unreleased_qty = linesData[k].qty - total_released_qty;
      var last_unreleased_pallets = linesData[k].pallets - total_released_pallets;
      // $.queryService.createUpdate("tm_order_base_line").eq("id",linesData[k].id).set("released_qty",total_released_qty).set("unreleased_qty",last_unreleased_qty).set("released_pallets",total_released_pallets).set("unreleased_pallets",last_unreleased_pallets).update();
      var updateObLineSql = "update tri_tm_order_base_line set released_qty = "+ total_released_qty +",unreleased_qty = "+ last_unreleased_qty
      //1.5.2、托盘数-按每托片数处理
      if (!_isNullOrEmpty(linesData[k].unreleased_pallets) && !_isNullOrEmpty(linesData[k].qty_per_pallet) && linesData[k].unreleased_pallets>0 && linesData[k].qty_per_pallet>0) {
        // a、托片数/托数/未发放托盘数不为空且大于0
        var multiple = Math.ceil(parseInt(linesData[k].unreleased_qty.toString())/parseInt(linesData[k].qty_per_pallet.toString())) //倍数-向上取整
        if (multiple >= linesData[k].unreleased_pallets) {
          // b、若算出的托数，大于等于未发放托数，则托数全部发放
          updateObLineSql = updateObLineSql +",released_pallets = "+ linesData[k].pallets +", unreleased_pallets = 0";
          // update.set("unreleased_pallets",0).set("released_pallets",linesData[k].pallets);
        }else {
          // c、若算出的托数，小于未发放托数，则按倍数发放托数
          updateObLineSql = updateObLineSql +",released_pallets = "+ (linesData[k].released_pallets+multiple) +", unreleased_pallets = " + (linesData[k].unreleased_pallets-multiple);
          // update.set("unreleased_pallets",linesData[k].unreleased_pallets-multiple).set("released_pallets",linesData[k].released_pallets+multiple);
          linesData[k].unreleased_pallets = multiple;
        }
      }else {
        updateObLineSql = updateObLineSql +",released_pallets = "+ total_released_pallets +", unreleased_pallets = "+ last_unreleased_pallets;
      }
       updateObLineSql = updateObLineSql +" where id = '"+ linesData[k].id +"'";
      logmsg("updateObLineSql==============" + updateObLineSql);
      $.queryService.jdbcTemplate.update(updateObLineSql);
    }
  }
  // 二、分BU发放
  if (tmOrderBaseDataBase.execute_bu == 'CMBU') {
    // 2.1、校验数据
    var returnMap = common.tmObSeaCheckToReleaseCmbu($,tmOrderBaseDataBase,linesData,check_map,type_check_map);
    var cost_center = returnMap.get("cost_center");
    var booking_no_str = returnMap.get("booking_no_str");
    // 2.2、构造头明细数据插表
    // 2.2.1、检查是否已存在按票计费标记订单
    var is_rate_bs_flag = 1;
    var orCheckIsRate = $.queryService.select("tm_order_release").eq("is_rate_bs","1").eq("order_base_id",tmOrderBaseDataBase.id).findAll();
    if (orCheckIsRate != null && orCheckIsRate.size() > 0) {
      is_rate_bs_flag = 0;
    }
    // 2.2.2、合并生成一条订单数据
    var order_release_id = createTmCmbuOrderRelease($,tmOrderBaseDataBase,cost_center,linesData,booking_no_str,is_rate_bs_flag,check_map)
  }else if (tmOrderBaseDataBase.execute_bu == 'TBU') {
    throw '暂不支持TBU数据发放'
  }else if (tmOrderBaseDataBase.execute_bu == 'MMBU') {
    throw '暂不支持MMBU数据发放'
  }else if (tmOrderBaseDataBase.execute_bu == 'ESBU') {
      // 2.1、校验数据
      var returnMap = common.tmObSeaCheckToReleaseESbu($,tmOrderBaseDataBase,linesData,check_map,type_check_map);
      var cost_center = returnMap.get("cost_center");
      var booking_no_str = returnMap.get("booking_no_str");
      // 2.2、构造头明细数据插表
      // 2.2.1、检查是否已存在按票计费标记订单
      var is_rate_bs_flag = 1;
      var orCheckIsRate = $.queryService.select("tm_order_release").eq("is_rate_bs","1").eq("order_base_id",tmOrderBaseDataBase.id).findAll();
      if (orCheckIsRate != null && orCheckIsRate.size() > 0) {
          is_rate_bs_flag = 0;
      }
      // 2.2.2、合并生成一条订单数据
      createTmCmbuOrderRelease($,tmOrderBaseDataBase,cost_center,linesData,booking_no_str,is_rate_bs_flag,check_map)
  }else {
    throw '暂不支持执行BU['+tmOrderBaseDataBase.execute_bu+']的数据发放'
  }
  // 三、更新基础订单头数据
  var select_obl_sql = "select sum(released_qty) as released_sum,sum(unreleased_qty) as unreleased_sum,sum(QTY) as qty_sum from tri_tm_order_base_line where scp_deleted!='Y' and order_base_id = '"+ rows[0].id +"'";
  logmsg("======select_obl_sql======" + select_obl_sql);
  var select_obl_list = $.queryService.jdbcTemplate.queryForList(select_obl_sql);
  logmsg("======select_obl_list======" + select_obl_list);
  if (select_obl_list.size() <= 0) {
    throw '出错，请联系管理员处理'
  }else {
    // logmsg("======select_obl_list[0].released_sum======" + select_obl_list[0].released_sum);
    // logmsg("======select_obl_list[0].qty_sum======" + select_obl_list[0].qty_sum);
    // logmsg("======ssss======" + (select_obl_list[0].released_sum.toString() == select_obl_list[0].qty_sum.toString()));
    if (select_obl_list[0].released_sum.toString() == select_obl_list[0].qty_sum.toString()) {
      // 全部发放
      $.queryService.createUpdate("tm_order_base").eq("id",rows[0].id).set("released_qty",select_obl_list[0].qty_sum).set("unreleased_qty",0).set("status","released").update();
    }else if (select_obl_list[0].unreleased_sum.toString() == select_obl_list[0].qty_sum.toString()) {
      // 未发放
      $.queryService.createUpdate("tm_order_base").eq("id",rows[0].id).set("released_qty",select_obl_list[0].released_sum).set("unreleased_qty",select_obl_list[0].unreleased_sum).set("status","new").update();
    }else {
      // 部分发放
      $.queryService.createUpdate("tm_order_base").eq("id",rows[0].id).set("released_qty",select_obl_list[0].released_sum).set("unreleased_qty",select_obl_list[0].unreleased_sum).set("status","partial_released").update();
    }
  }
  // 10、返回信息
  response.code = "none";
  response.message = "发放成功";
}

//CMBU国内基础订单发放校验公共方法
common.tmObInlandCheckToReleaseCmbu = function($,tmOrderBaseDataBase,tmOrderBaseLines,check_map,type_check_map){
  //1、基础订单校验
  //1.2、校验是否需要订舱委托且是否订舱委托完成
  if (_isNullOrEmpty(tmOrderBaseDataBase.transport_mode)) {
    //基础订单[{0}]未填写运输方式
    var args=[tmOrderBaseDataBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoTransportMode", args, "默认内容");
  }

  //1.3、托书号/订舱号、提单号不能同时为空
  var booking_no_str = "";
  if (_isNullOrEmpty(tmOrderBaseDataBase.bl_no) && _isNullOrEmpty(tmOrderBaseDataBase.booking_no)) {
    //基础订单[{0}]的托书号/订舱号和提单号不能全部为空
    var args=[tmOrderBaseDataBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoBookingNoOrBlNo", args, "默认内容");
  }else if (_isNullOrEmpty(tmOrderBaseDataBase.bl_no) && !_isNullOrEmpty(tmOrderBaseDataBase.booking_no)) {
    booking_no_str = tmOrderBaseDataBase.booking_no;
  }else if (!_isNullOrEmpty(tmOrderBaseDataBase.bl_no) && _isNullOrEmpty(tmOrderBaseDataBase.booking_no)) {
    booking_no_str = tmOrderBaseDataBase.bl_no;
  }

  //1.4、校验预计提货时间是否填写
  if (_isNullOrEmpty(tmOrderBaseDataBase.early_pickup_date)) {
    //基础订单[{0}]未填写预计提货时间
    var args=[tmOrderBaseDataBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoEarlyPickDate", args, "默认内容");
  }

  //1.5、订单类型校验
  if (common.isNullOrEmpty(tmOrderBaseDataBase.order_type)) {
    //基础订单[{0}]的订单类型不能为空
    var args=[tmOrderBaseDataBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoOrderType", args, "默认内容");
  }else {
    var order_type_check_list = common.arrayList();
    if (!check_map.order_type) {
      // check_map里没有订单类型校验数据
      check_map.order_type = $.queryService.select("choice").eq("category","order_type_cmbu").findAll();
    }
    order_type_check_list = check_map.order_type;
    var check_order_type = true;
    for (var k = 0; k < order_type_check_list.length; k++) {
      if (order_type_check_list[k].value == tmOrderBaseDataBase.order_type) {
        check_order_type = false;
        break;
      }
    }
    if (check_order_type) {
      //基础订单[{0}]的订单类型填写错误
      var args=[tmOrderBaseDataBase.order_base_no]
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBWrongOrderType", args, "默认内容");
    }
  }


  //1.7、eFlow号相关校验
  if (!common.isNullOrEmpty(tmOrderBaseDataBase.eflow)) {
    // eFlow号不为空，eFlow号是否填写错误
    if(!/^[0-9]*$/.test(tmOrderBaseDataBase.eflow)){
        //基础订单[{0}]的eFlow号[{1}]无效
        var args=[tmOrderBaseDataBase.order_base_no,tmOrderBaseDataBase.eflow]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoLotNo", args, "默认内容");
    }
  }else {
    // eFlow号为空
    // 销售区域是否对应成本中心
    // 销售区域
    if (!common.isNullOrEmpty(tmOrderBaseDataBase.sales_area)) {
      // 销售区域不为空时，查询基础数据对应关系-SALE_ZONE_TO_COST_CENTER
      var sales_area_check_list = common.arrayList();
      if (!check_map.sales_area) {
        var sql = "select sou1,sou2,des from tri_md_base_data where query_type='SALE_ZONE_TO_COST_CENTER' and sou1 is not null group by sou1,sou2,des order by sou2";
        check_map.sales_area = $.queryService.jdbcTemplate.queryForList(sql);
      }
      sales_area_check_list = check_map.sales_area;
      var check_sales_area = true;
      for (var i = 0; i < sales_area_check_list.length; i++) {
        if (sales_area_check_list[i].sou1 == tmOrderBaseDataBase.sales_area) {
          check_sales_area = false;
          break;
        }
      }
      if (check_sales_area) {
        //基础订单[{0}]的销售区域[{1}]不在对应关系内
        var args=[tmOrderBaseDataBase.order_base_no,tmOrderBaseDataBase.sales_area]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBWrongSalesAreaToBaseData", args, "默认内容");
      }
    }
  }

  //1.10、车型厢型
  if (!_isNullOrEmpty(tmOrderBaseDataBase.equipment_group)) {
    var equipment_check_list = common.arrayList();
    if (!check_map.equipment) {
      check_map.equipment = $.queryService.select("md_equipment_truck_query").findAll();
    }
    equipment_check_list = check_map.equipment;
    var check_equipment = true;
    for (var i = 0; i < equipment_check_list.length; i++) {
      if (equipment_check_list[i].code == tmOrderBaseDataBase.equipment_group) {
        check_equipment = false;
        break;
      }
    }
    if (check_equipment) {
      throw '车型填写错误'
    }
  }else {
    throw '车型不能为空'
  }

  // //1.12、多式联运----去除数据有效性校验？
  // if (common.isNullOrEmpty(tmOrderBaseDataBase.multimodal_transport)) {
  //   throw 'MODE(多式联运)不能为空'
  // }

  //2、基础订单明细校验
  for (var k = 0; k < tmOrderBaseLines.length; k++) {
    //2.0、数据有效性校验
    if(tmOrderBaseLines[k].scp_deleted=="Y"){
      throw "基础订单明细：["+tmOrderBaseLines[k].order_base_line_no+"]已有删除标识,不能发放"
    }
    if (common.isNullOrEmpty(tmOrderBaseLines[k].unreleased_qty)) {
      throw '基础订单明细：['+ tmOrderBaseLines[k].order_base_line_no +']未填写发放数量';
    }else if (tmOrderBaseLines[k].unreleased_qty <= 0) {
      throw '基础订单明细：['+ tmOrderBaseLines[k].order_base_line_no +']填写的发放数量不能小于或等于0';
    }
    var tmOrderBaseDataBaseLineCheck = $.queryService.select("tm_order_base_line").eq("id",tmOrderBaseLines[k].id).find();
    if (common.isNullOrEmptyNew(tmOrderBaseDataBaseLineCheck) || tmOrderBaseDataBaseLineCheck.version != tmOrderBaseLines[k].version) {
      throw '基础订单明细['+ tmOrderBaseLines[k].order_base_line_no +']已被他人更新，请刷新后重试'
    }
    //2.1、货品校验----去除数据有效性校验
     if(tmOrderBaseDataBase.data_source!="BPM"){
        if (common.isNullOrEmpty(tmOrderBaseLines[k].product_id) || common.isNullOrEmpty(tmOrderBaseLines[k].product_code)) {
        throw '基础订单明细产品不能为空'
         }
   }

    //2.2、组件无柜号不能发放
    if (tmOrderBaseDataBase.order_type.indexOf("组件") >= 0) {
      if (_isNullOrEmpty(tmOrderBaseLines[k].product_type)) {
        //2.2.1、基础订单明细上无组件货物类型标识
        var product_type = '';
        if (!type_check_map.get(tmOrderBaseLines[k].product_id)) {
          var zjlj_list= $.queryService.select("md_product").eq("id",tmOrderBaseLines[k].product_id).findAll("type")
          if (zjlj_list.length && zjlj_list[0].category1.indexOf("组件") >= 0){
            type_check_map.put(tmOrderBaseLines[k].product_id,"组件");
            product_type = "组件"; //产品-产品类型
          }else{
            type_check_map.put(tmOrderBaseLines[k].product_id,"料件");
            product_type = "料件"; //产品-产品类型
          }
        }else {
          product_type = type_check_map.get(tmOrderBaseLines[k].product_id); //产品-产品类型
        }

        if (product_type == "组件" && _isNullOrEmpty(tmOrderBaseLines[k].lot_no)) {
          //基础订单[{0}]的产品[{1}]无柜号，不能发放
          var args=[tmOrderBaseDataBase.order_base_no,tmOrderBaseLines[k].product_code]
          throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoLotNo", args, "默认内容");
        }
      }else {
        //2.2.2、基础订单明细上有组件货物类型标识
        if (tmOrderBaseLines[k].product_type.indexOf("组件")>=0 && _isNullOrEmpty(tmOrderBaseLines[k].lot_no)) {
          //基础订单[{0}]的产品[{1}]无柜号，不能发放
          var args=[tmOrderBaseDataBase.order_base_no,tmOrderBaseLines[k].product_code]
          throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoLotNo", args, "默认内容");
        }
      }
    }

    //2.3、结算公司(账套)校验
    if (common.isNullOrEmpty(tmOrderBaseLines[k].ac_set)) {
      //'结算公司不能为空'
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkTmOrderBaseLineNoACSet");
    }
    if (tmOrderBaseLines[0].ac_set != tmOrderBaseLines[k].ac_set) {
      throw '勾选的明细数据中结算公司不一致，不能合并发放'
    }

    //2.4、始发地/目的地/起运港/目的港----去除有效性校验？
    if (common.isNullOrEmpty(tmOrderBaseLines[k].source_location_id)) {
      //'始发地不能为空'
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkTmOrderBaseLineNoSourceLoc");
    }
    if (common.isNullOrEmpty(tmOrderBaseLines[k].dest_location_id)) {
      //'目的地不能为空'
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkTmOrderBaseLineNoDestLoc");
    }
  }

  //3、匹配成本中心
  // 根据销售区域或EFLOW号，找到对应的成本中心
  var cost_center = '';
  var eflow_sale_zone_to_cost_flag = true;
  if (!common.isNullOrEmpty(tmOrderBaseDataBase.eflow)) {
    // 3.1、eflow号不为空时
    var check_eflowto_cost_sql = "SELECT COST_CENTER_CODE des from TRI_VW_OTM_DOMESTICTRANSAPP WHERE TASK_ID = trim('"+ tmOrderBaseDataBase.eflow +"')";
    var check_eflowto_cost_list = $.queryService.jdbcTemplate.queryForList(check_eflowto_cost_sql);
    if (check_eflowto_cost_list.size() > 0) {
      eflow_sale_zone_to_cost_flag = false;
      cost_center = check_eflowto_cost_list[0].des;
    }else {
      var check_eflowto_cost_sql2 = "SELECT COST_CENTER_CODE des from TRI_VW_OTM_OUTSIDE_OEMTRANSAPP WHERE TASK_ID = trim('"+ tmOrderBaseDataBase.eflow +"')";
      var check_eflowto_cost_list2 = $.queryService.jdbcTemplate.queryForList(check_eflowto_cost_sql2);
      if (check_eflowto_cost_list2.size() > 0) {
        eflow_sale_zone_to_cost_flag = false;
        cost_center = check_eflowto_cost_list[0].des;
      }
    }
  }

  if (eflow_sale_zone_to_cost_flag) {
    //3.2、根据eflow号查询不到成本中心，或eflow号为空，则校验销售区域是否能找到对应的成本中心
    if (!common.isNullOrEmpty(tmOrderBaseDataBase.sales_area)) {
      // 销售区域不为空时，查询基础数据对应关系-SALE_ZONE_TO_COST_CENTER
      //eFlow号为空时，销售区域不能为空
      if (common.isNullOrEmpty(tmOrderBaseDataBase.eflow)) {
        if (common.isNullOrEmpty(tmOrderBaseDataBase.sales_area)) {
          //基础订单[{0}]eflow号为空时，销售区域不能为空
          var args=[tmOrderBaseDataBase.order_base_no]
          throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoEFlowAndCostCenter", args, "默认内容");
        }
      }
      var sales_area_check_list = common.arrayList();
      if (!check_map.sales_area) {
        var sql = "select sou1,sou2,des from tri_md_base_data where query_type='SALE_ZONE_TO_COST_CENTER' and sou1 is not null group by sou1,sou2,des order by sou2";
        check_map.sales_area = $.queryService.jdbcTemplate.queryForList(sql);
      }
      sales_area_check_list = check_map.sales_area;
      var check_sales_area_to_center = true;
      for (var k = 0; k < sales_area_check_list.length; k++) {
        if (sales_area_check_list[k].sou1 == tmOrderBaseDataBase.sales_area) {
          if (common.isNullOrEmpty(sales_area_check_list[k].sou2)) {
            // sou2为空时
            check_sales_area_to_center = false;
            cost_center = sales_area_check_list[k].des;
            // break; //2023-02-20 gaoyang 国际成本中心需要根据销售类型判断-若sou2为空时匹配到的成本中心，不再break
          }else {
            if (sales_area_check_list[k].sou2 == tmOrderBaseDataBase.channel) {
              // sou2不为空时
              check_sales_area_to_center = false;
              cost_center = sales_area_check_list[k].des;
              break;
            }
          }
        }
      }
      if (check_sales_area_to_center) {
        //基础订单[{0}]根据销售区域或EFLOW号，找不到对应的成本中心
        var args=[tmOrderBaseDataBase.order_base_no]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoCostCenter", args, "默认内容");
      }
    }else {
      // 3.3、国际订单，销售区域为空时，成本中心为0
      var cost_center_null = $.queryService.select("basemodel").eq("query_type","SALE_ZONE_TO_COST_CENTER").isNull("sou1").findAll();
      if (cost_center_null.size() > 0) {
        cost_center = cost_center_null[0].des;
      }else {
        cost_center = '0';
      }
    }
  }
  var returnMap = common.hashMap()
  returnMap.put("cost_center",cost_center)
  returnMap.put("booking_no_str",booking_no_str)
  return returnMap;
}

//基础订单-国内业务-按明细发放
actions.tmObInlandReleaseToOrByLines = function($,namespace, request, response) {
  //一、接收页面传来的数据
  // $.jdbcTemplate.update("call vpd.set_user('"+ $.userName  +"')")
  var rows = request.body.selectedRows;
  var linesData = request.body.aux.linesData;
  var selectAll = request.body.aux.selectAll;
  logmsg("=====tmObInlandReleaseToOrByLines-rows=====" + rows);
  logmsg("=====tmObInlandReleaseToOrByLines-selectAll=====" + selectAll);
  var check_map = common.hashMap();
  var type_check_map = common.hashMap();

  // 二、按明细发放时，判断是否勾选明细数据行，否则全部发放，是则按勾选的明细数据发放
  // logmsg("(linesData.size() <= 0 || selectAll)============" + (linesData.size() <= 0 || selectAll));
  if (linesData.size() <= 0 || selectAll) {
    //三、未勾选明细数据，或全选了明细数据，则基础订单全部发放
    for (var i = 0; i < rows.length; i++) {
      //循环基础订单，分别全量发放
      //3.0、版本号校验
      if (common.isNullOrEmptyNew(rows[i])) {
        //请勾选基础订单进行操作
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkTmOrderBaseIsNull", args, "默认内容");
      }
      var tmOrderBaseDataBase = $.queryService.select("tm_order_base").eq("id",rows[i].id).find();
      if (common.isNullOrEmptyNew(tmOrderBaseDataBase) || tmOrderBaseDataBase.version != rows[i].version) {
        //基础订单[{0}]已被他人更新，请刷新后重试
        var args=[tmOrderBaseDataBase.order_base_no]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBVersion", args, "默认内容");
      }
      //3.1、查询所有未发放完成的基础订单明细
      var tmOrderBaseLinesDataBase = $.queryService.select("tm_order_base_line").eq("order_base_id",rows[i].id).gt("unreleased_qty",0).ne("scp_deleted","Y").findAll();
      logmsg("tmOrderBaseDataBase============" + tmOrderBaseDataBase);
      logmsg("tmOrderBaseDataBase.execute_bu============" + tmOrderBaseDataBase.execute_bu);
      //3.2、区分BU处理
      if (tmOrderBaseDataBase.execute_bu == 'CMBU') {
        //3.2.1、校验数据
        var returnMap = common.tmObInlandCheckToReleaseCmbu($,tmOrderBaseDataBase,tmOrderBaseLinesDataBase,check_map,type_check_map);
        var cost_center = returnMap.get("cost_center");
        var booking_no_str = returnMap.get("booking_no_str");
        //3.2.2、构造头明细数据插表
        //3.2.2.1、检查是否已存在按票计费标记订单
        var is_rate_bs_flag = 1;
        var orCheckIsRate = $.queryService.select("tm_order_release").eq("is_rate_bs","1").eq("order_base_id",tmOrderBaseDataBase.id).findAll();
        if (orCheckIsRate != null && orCheckIsRate.size() > 0) {
          is_rate_bs_flag = 0;
        }
        //3.2.2.2、循环基础订单明细分别构造数据
        for (var k = 0; k < tmOrderBaseLinesDataBase.length; k++) {
          if (k > 0) {
            is_rate_bs_flag = 0;
          }
          if (tmOrderBaseLinesDataBase[k].unreleased_qty > 0) {
            //a、有发放数量的明细数据才参与发放
            var releaseLines = common.arrayList();
            releaseLines.add(tmOrderBaseLinesDataBase[k]);
            var order_release_id = createTmCmbuOrderRelease($,tmOrderBaseDataBase,cost_center,releaseLines,booking_no_str,is_rate_bs_flag,check_map)
          }
        }
      }else if (tmOrderBaseDataBase.execute_bu == 'TBU') {
        throw '暂不支持TBU数据发放'
      }else if (tmOrderBaseDataBase.execute_bu == 'MMBU') {
        throw '暂不支持MMBU数据发放'
      }else if (tmOrderBaseDataBase.execute_bu == 'ESBU') {
        throw '暂不支持ESBU数据发放'
      }else {
        throw '暂不支持执行BU['+tmOrderBaseDataBase.execute_bu+']的数据发放'
      }
      //3.3、更新基础订单已发放数量、未发放数量及状态
      $.queryService.createUpdate("tm_order_base").eq("id",tmOrderBaseDataBase.id).set("released_qty",tmOrderBaseDataBase.qty).set("unreleased_qty",0).set("status","released").update();
      var update_line_sql = "update tri_tm_order_base_line set released_qty = qty,unreleased_qty = 0,released_pallets = pallets,unreleased_pallets = 0 where scp_deleted!='Y' and order_base_id = '"+ tmOrderBaseDataBase.id +"'";
      logmsg("===========update_line_sql===========" + update_line_sql);
      $.queryService.jdbcTemplate.update(update_line_sql);
    }
  }else {
    //四、勾选了部分明细数据，则将对应的明细全部发放
    //4.1、循环明细数据按基础订单分类，并记录头信息用于统一更新头状态
    var head_map = common.hashMap();  //用于记录头信息
    for (var i = 0; i < linesData.length; i++) {
      var order_base_id = linesData[i].order_base_id;
      //4.1.1、重新获取明细数据
      var tmOrderBaseLinesDataBase = $.queryService.select("tm_order_base_line").eq("id",linesData[i].id).findAll();
      if (!head_map[linesData[i].order_base_id]) {
        var tmOrderBaseDataBase = $.queryService.select("tm_order_base").eq("id",rows[i].id).find();
        if (common.isNullOrEmptyNew(tmOrderBaseDataBase) || tmOrderBaseDataBase.version != rows[i].version) {
          //基础订单[{0}]已被他人更新，请刷新后重试
          var args=[tmOrderBaseDataBase.order_base_no]
          throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBVersion", args, "默认内容");
        }
        head_map.put(linesData[i].order_base_id,tmOrderBaseDataBase);
      }
      var tmOrderBaseDataBase = head_map[linesData[i].order_base_id];
      //4.1.2、分BU处理
      if (tmOrderBaseDataBase.execute_bu == 'CMBU') {
        //4.1.3、校验数据
        var returnMap = common.tmObInlandCheckToReleaseCmbu($,tmOrderBaseDataBase,tmOrderBaseLinesDataBase,check_map,type_check_map);
        var cost_center = returnMap.get("cost_center");
        var booking_no_str = returnMap.get("booking_no_str");
        //4.1.4、构造头明细数据插表
        //4.1.4.1、检查是否已存在按票计费标记订单
        var is_rate_bs_flag = 1;
        var orCheckIsRate = $.queryService.select("tm_order_release").eq("is_rate_bs","1").eq("order_base_id",tmOrderBaseDataBase.id).findAll();
        if (orCheckIsRate != null && orCheckIsRate.size() > 0) {
          is_rate_bs_flag = 0;
        }
        //4.1.4.2、循环基础订单明细分别构造数据
        for (var k = 0; k < tmOrderBaseLinesDataBase.length; k++) {
          if (k > 0) {
            is_rate_bs_flag = 0;
          }
          if (tmOrderBaseLinesDataBase[k].unreleased_qty > 0) {
            //a、有发放数量的明细数据才参与发放
            var releaseLines = common.arrayList();
            releaseLines.add(tmOrderBaseLinesDataBase[k]);
            var order_release_id = createTmCmbuOrderRelease($,tmOrderBaseDataBase,cost_center,releaseLines,booking_no_str,is_rate_bs_flag,check_map)
          }
        }
      }else if (tmOrderBaseDataBase.execute_bu == 'TBU') {
        throw '暂不支持TBU数据发放'
      }else if (tmOrderBaseDataBase.execute_bu == 'MMBU') {
        throw '暂不支持MMBU数据发放'
      }else if (tmOrderBaseDataBase.execute_bu == 'ESBU') {
        throw '暂不支持ESBU数据发放'
      }else {
        throw '暂不支持执行BU['+tmOrderBaseDataBase.execute_bu+']的数据发放'
      }
      //4.1.5、更新明细数据
      var update_line_sql = "update tri_tm_order_base_line set released_qty = qty,unreleased_qty = 0,released_pallets = pallets,unreleased_pallets = 0 where id = '"+ linesData[i].id +"' and scp_deleted != 'Y'";
      logmsg("===========update_line_sql===========" + update_line_sql);
      $.queryService.jdbcTemplate.update(update_line_sql);
    }
    //4.2、循环头信息分别处理状态
    for (var key in head_map) {
      var tmOrderBaseDataBase = head_map.get(key);
      var order_base_map = head_map.get(key);
      var check_sql = "select sum(released_qty) as released_sum,sum(unreleased_qty) as unreleased_sum,sum(QTY) as qty_sum from tri_tm_order_base_line where scp_deleted!='Y' and order_base_id = '"+ tmOrderBaseDataBase.id +"'";
      var check_list = $.queryService.jdbcTemplate.queryForList(check_sql);
      logmsg("=========check_list[0].qty_sum==========" + check_list[0].qty_sum);
      logmsg("=========check_list[0].unreleased_sum==========" + check_list[0].unreleased_sum);
      logmsg("=========check_list[0].unreleased_sum == 0==========" + (check_list[0].unreleased_sum == 0));
      logmsg("=========check_list[0].qty_sum > check_list[0].unreleased_sum==========" + (check_list[0].qty_sum > check_list[0].unreleased_sum));
      if (check_list[0].released_sum.toString() == check_list[0].qty_sum.toString()) {
        // 全部发放
        $.queryService.createUpdate("tm_order_base").eq("id",tmOrderBaseDataBase.id).set("released_qty",check_list[0].qty_sum).set("unreleased_qty",0).set("status","released").update();
      }else if (check_list[0].unreleased_sum.toString() == check_list[0].qty_sum.toString()) {
        // 未发放
        $.queryService.createUpdate("tm_order_base").eq("id",tmOrderBaseDataBase.id).set("released_qty",check_list[0].released_sum).set("unreleased_qty",check_list[0].unreleased_sum).set("status","new").update();
      }else {
        // 部分发放
        $.queryService.createUpdate("tm_order_base").eq("id",tmOrderBaseDataBase.id).set("released_qty",check_list[0].released_sum).set("unreleased_qty",check_list[0].unreleased_sum).set("status","partial_released").update();
      }
    }
  }
}

//基础订单-国内业务-按数量发放
actions.tmObInlandReleaseToOrByQty = function($,namespace, request, response) {
  //一、接收页面传来的数据
  // 1.1、获取数据
  var rows = request.body.selectedRows;
  var linesData = request.body.aux.linesData;
  var selectAll = request.body.aux.selectAll;
  logmsg("=====tmObInlandReleaseToOrByQty-rows=====" + rows);
  logmsg("=====tmObInlandReleaseToOrByQty-selectAll=====" + selectAll);
  logmsg("=====tmObInlandReleaseToOrByQty-linesData=====" + linesData);
  logmsg("=====tmObInlandReleaseToOrByQty-selectAll=====" + selectAll);
  var check_map = common.hashMap();
  var type_check_map = common.hashMap();
  var is_refnum = true;

  // 1.2、版本号校验
  if (rows == null || rows.size() <= 0 || rows.size() > 1) {
    throw '请勾选一条基础订单操作'
  }
  if (common.isNullOrEmptyNew(rows[0])) {
    //请勾选基础订单进行操作
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkTmOrderBaseIsNull", args, "默认内容");
  }
  var tmOrderBaseDataBase = $.queryService.select("tm_order_base").eq("id",rows[0].id).find();
  if (common.isNullOrEmptyNew(tmOrderBaseDataBase) || tmOrderBaseDataBase.version != rows[0].version) {
    //基础订单[{0}]已被他人更新，请刷新后重试
    var args=[tmOrderBaseDataBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBVersion", args, "默认内容");
  }

  // 1.3、若勾选了全部明细，则重新获取明细数据
  if (selectAll) {
    var obl_id_list = common.arrayList();
    for (var i = 0; i < linesData.length; i++) {
      obl_id_list.add(linesData[i].id);
    }
    var linesDataOther = $.queryService.select("tm_order_base_line_query").eq("order_base_id",tmOrderBaseDataBase.id).notIn("id",obl_id_list).ne("scp_deleted","Y").gt("unreleased_qty",0).findAll();
    if (linesDataOther.length > 0) {
      linesData.addAll(linesDataOther);
    }
    logmsg("=====linesData.length=====2=====" + linesData.length);
  }

  // 1.4、校验是否勾选发货通知明细
  if (scpListIsNullOrEmpty(linesData)) {
    throw '请勾选基础订单明细数据进行发放';
  }
  // 1.5、校验明细数据及更新数量
  for (var k = 0; k < linesData.length; k++) {
    //1.5.1、数量
    var total_released_qty = parseInt(linesData[k].unreleased_qty.toString()) + (common.isNullOrEmpty(linesData[k].released_qty) ? 0 : parseInt(linesData[k].released_qty));
    var total_released_pallets = (common.isNullOrEmpty(linesData[k].unreleased_pallets) ? 0 : parseInt(linesData[k].unreleased_pallets.toString())) + (common.isNullOrEmpty(linesData[k].released_pallets) ? 0 : parseInt(linesData[k].released_pallets));
    if (total_released_qty > linesData[k].qty) {
      throw '基础订单明细：['+ linesData[k].order_base_line_no +']，填写的发放数量不能大于未发放数量';
    }else {
      // 更新已发放数量
      var last_unreleased_qty = linesData[k].qty - total_released_qty;
      var last_unreleased_pallets = linesData[k].pallets - total_released_pallets;
      // $.queryService.createUpdate("tm_order_base_line").eq("id",linesData[k].id).set("released_qty",total_released_qty).set("unreleased_qty",last_unreleased_qty).set("released_pallets",total_released_pallets).set("unreleased_pallets",last_unreleased_pallets).update();
      var updateObLineSql = "update tri_tm_order_base_line set released_qty = "+ total_released_qty +",unreleased_qty = "+ last_unreleased_qty
      //1.5.2、托盘数-按每托片数处理
      if (!_isNullOrEmpty(linesData[k].unreleased_pallets) && !_isNullOrEmpty(linesData[k].qty_per_pallet) && linesData[k].unreleased_pallets>0 && linesData[k].qty_per_pallet>0) {
        // a、托片数/托数/未发放托盘数不为空且大于0
        var multiple = Math.ceil(parseInt(linesData[k].unreleased_qty.toString())/parseInt(linesData[k].qty_per_pallet.toString())) //倍数-向上取整
        if (multiple >= linesData[k].unreleased_pallets) {
          // b、若算出的托数，大于等于未发放托数，则托数全部发放
          updateObLineSql = updateObLineSql +",released_pallets = "+ linesData[k].pallets +", unreleased_pallets = 0";
          // update.set("unreleased_pallets",0).set("released_pallets",linesData[k].pallets);
        }else {
          // c、若算出的托数，小于未发放托数，则按倍数发放托数
          updateObLineSql = updateObLineSql +",released_pallets = "+ (linesData[k].released_pallets+multiple) +", unreleased_pallets = " + (linesData[k].unreleased_pallets-multiple);
          // update.set("unreleased_pallets",linesData[k].unreleased_pallets-multiple).set("released_pallets",linesData[k].released_pallets+multiple);
          linesData[k].unreleased_pallets = multiple;
        }
      }else {
        updateObLineSql = updateObLineSql +",released_pallets = "+ total_released_pallets +", unreleased_pallets = "+ last_unreleased_pallets;
      }
       updateObLineSql = updateObLineSql +" where id = '"+ linesData[k].id +"'";
      logmsg("updateObLineSql==============" + updateObLineSql);
      $.queryService.jdbcTemplate.update(updateObLineSql);
    }
  }
  // 二、分BU发放
  if (tmOrderBaseDataBase.execute_bu == 'CMBU') {
    // 2.1、校验数据
    var returnMap = common.tmObInlandCheckToReleaseCmbu($,tmOrderBaseDataBase,linesData,check_map,type_check_map);
    var cost_center = returnMap.get("cost_center");
    var booking_no_str = returnMap.get("booking_no_str");
    // 2.2、构造头明细数据插表
    // 2.2.1、检查是否已存在按票计费标记订单
    var is_rate_bs_flag = 1;
    var orCheckIsRate = $.queryService.select("tm_order_release").eq("is_rate_bs","1").eq("order_base_id",tmOrderBaseDataBase.id).findAll();
    if (orCheckIsRate != null && orCheckIsRate.size() > 0) {
      is_rate_bs_flag = 0;
    }
    // 2.2.2、合并生成一条订单数据
    var order_release_id = createTmCmbuOrderRelease($,tmOrderBaseDataBase,cost_center,linesData,booking_no_str,is_rate_bs_flag,check_map)
  }else if (tmOrderBaseDataBase.execute_bu == 'TBU') {
    throw '暂不支持TBU数据发放'
  }else if (tmOrderBaseDataBase.execute_bu == 'MMBU') {
    throw '暂不支持MMBU数据发放'
  }else if (tmOrderBaseDataBase.execute_bu == 'ESBU') {
    throw '暂不支持ESBU数据发放'
  }else {
    throw '暂不支持执行BU['+tmOrderBaseDataBase.execute_bu+']的数据发放'
  }
  // 三、更新基础订单头数据
  var select_obl_sql = "select sum(released_qty) as released_sum,sum(unreleased_qty) as unreleased_sum,sum(QTY) as qty_sum from tri_tm_order_base_line where scp_deleted!='Y' and order_base_id = '"+ rows[0].id +"'";
  logmsg("======select_obl_sql======" + select_obl_sql);
  var select_obl_list = $.queryService.jdbcTemplate.queryForList(select_obl_sql);
  logmsg("======select_obl_list======" + select_obl_list);
  if (select_obl_list.size() <= 0) {
    throw '出错，请联系管理员处理'
  }else {
    // logmsg("======select_obl_list[0].released_sum======" + select_obl_list[0].released_sum);
    // logmsg("======select_obl_list[0].qty_sum======" + select_obl_list[0].qty_sum);
    // logmsg("======ssss======" + (select_obl_list[0].released_sum.toString() == select_obl_list[0].qty_sum.toString()));
    if (select_obl_list[0].released_sum.toString() == select_obl_list[0].qty_sum.toString()) {
      // 全部发放
      $.queryService.createUpdate("tm_order_base").eq("id",rows[0].id).set("released_qty",select_obl_list[0].qty_sum).set("unreleased_qty",0).set("status","released").update();
    }else if (select_obl_list[0].unreleased_sum.toString() == select_obl_list[0].qty_sum.toString()) {
      // 未发放
      $.queryService.createUpdate("tm_order_base").eq("id",rows[0].id).set("released_qty",select_obl_list[0].released_sum).set("unreleased_qty",select_obl_list[0].unreleased_sum).set("status","new").update();
    }else {
      // 部分发放
      $.queryService.createUpdate("tm_order_base").eq("id",rows[0].id).set("released_qty",select_obl_list[0].released_sum).set("unreleased_qty",select_obl_list[0].unreleased_sum).set("status","partial_released").update();
    }
  }
  // 10、返回信息
  response.code = "none";
  response.message = "发放成功";
}

//基础订单-报关信息同步按钮触发
actions.tm_customs_declaration_info_sync = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var error_message=''
    var remark=request.body.aux.remark
    rows.forEach(function (row) {
        //校验必填项
        var necessary=common.tm_check_customs_declaration_info($,row)
        var list=common.arrayList()
        var flag=true
        if (!common.isNullOrEmpty(necessary)){
            error_message+=necessary
            flag=false
        }
        //校验是否有运单并且生成费用
        //var shipment_list=$.queryService.select("tm_shipment").eq("order_base_no",row.order_base_no).findAll();
        var sql="select id from tri_tm_shipment where order_base_no='"+row.order_base_no+"'";
        var shipment_list=$.getQueryService().getJdbcTemplate().queryForList(sql)
        if(shipment_list.length<=0){
            //error_message+='基础订单ID为'+row.order_base_xid+'的订单未生成运单,不能同步报关信息;'
            error_message+=$.getProject().getMessageSourceAccessor().getMessage("response.tm_customs_declaration_info_sync.no_shipment", [row.order_base_no], "默认内容");
            flag=false
        }
        list.add(row)
        try {
            if (flag){
                var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
                var ob_lines=$.queryService.select("tm_order_base_line_query").eq("order_base_id",row.id).findAll()
                var obl_no_list=common.arrayList()
                ob_lines.forEach(function (item){
                    if(common.isNullOrEmpty(item.gd_no)){
                        obl_no_list.add(item.order_base_line_no)
                    }
                })
                if(obl_no_list.size()>0){
                    error_message+=obl_no_list+"关单号为空,请检查"
                }else{
                    //调用报关信息同步接口
                    var result=adapterProtocolService.outputs(null, "blInformationSync", ob_lines);
                    //判断message
                    var err_message=JSON.parse(result).ErrorMessage
                    var split_list=err_message.replaceAll("\\s*","").split(";")
                    logmsg("====返回的数量为"+split_list.length)
                    var success_gd_no_list=common.arrayList()
                    for (var i = 0; i < split_list.length; i++) {
                        if(!common.isNullOrEmpty(split_list[i])){
                            split_list[i]=split_list[i].replaceAll("\\s*","")
                            if(split_list[i].indexOf("成功")>=0){
                                success_gd_no_list.add(split_list[i].substring(0,split_list[i].indexOf(":")))
                            }
                            if (!split_list[i].indexOf("订舱号已存在")>0){
                                error_message+=split_list[i]
                            }
                        }
                    }
                    logmsg("====成功的关单号为"+success_gd_no_list)
                    if(success_gd_no_list.size()>0){
                        //报关同步成功可以发送邮件
                        common.tmSendEmailToGuAndWorkGroup($,list,success_gd_no_list,null,null,remark)
                        //然后触发提单柜号信息同步接口
                        try {
                            //调用提单柜号信息同步接口
                            var success_gd_nos=$.queryService.select("tm_order_base_line_query").in("gd_no",success_gd_no_list).findAll()
                            adapterProtocolService.outputs(null, "bl_lot_info_to_cms", success_gd_nos);
                        } catch (e) {
                            logmsg("=====提单柜号信息同步报错"+e)
                        }
                    }
                }
            }
        } catch (e) {
            error_message+=e.toString()
        }
    })
    logmsg("===========message为"+error_message)
    if (common.isNullOrEmpty(error_message)){
        response.code = "none";
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_customs_declaration_info_sync.success")
    }else{
        response.message = error_message
        response.messageType = 'error'
    }

}
//校验报关信息同步接口必填字段
common.tm_check_customs_declaration_info=function ($,row) {
    var error_message=null
    var check_map=common.hashMap(
        "bl_no","提单号",
        "carrier","承运商",
        "early_pickup_date","预计提货时间",
        "transport_mode","运输方式",
        "sales_area","销售区域"
    )
    check_map.forEach(function (key,value) {
        if (common.isNullOrEmpty(row[key])){
            throw "基础订单号为"+row.order_base_no+"的"+value+"为空"
        }
    })
   /* if(common.isNullOrEmpty(row.bl_no)){
        error_message='基础订单ID为'+row.order_base_xid+'的订单提单号为空;'
    }else if(common.isNullOrEmpty(row.servprov_gid)){
        error_message='基础订单ID为'+row.order_base_xid+'的订单承运商为空;'
    }else if(common.isNullOrEmpty(row.early_pickup_date)){
        error_message='基础订单ID为'+row.order_base_xid+'的订单预计提货日期为空;'
    }else if(common.isNullOrEmpty(row.transport_mode)){
        error_message='基础订单ID为'+row.order_base_xid+'的订单运输方式为空;'
    }else if(common.isNullOrEmpty(row.sales_area)){
        error_message='基础订单ID为'+row.order_base_xid+'的订单销售区域为空;'
    }*/
    var cost=0
    var shipmentlist=$.queryService.select("tm_shipment").eq("order_base_no",row.order_base_no).in("shipment_type","3,5,6").findAll()
    shipmentlist.forEach(function (shipment) {
        var cost_list=$.queryService.select("tm_shipment_cost").eq("shipment_no",shipment.shipment_no).eq("currency","USD").eq("rate_item","海运费").findAll("cost","currency")
        if (cost_list.length){
            cost_list.forEach(function (cost_item) {
                cost+=common.isNullOrEmpty(shipment.hainan_additive_ratio)?parseFloat(cost_item.cost):(parseFloat(cost_item.cost)*parseFloat(shipment.hainan_additive_ratio))
            })
        }
    })
    if(row.inco_term && row.inco_term.indexOf("F")==0){

    }else if(cost==0){
        // 250530 gaoyang 暂去除费用为0的校验
        // error_message=row.order_base_no+'没有费用;'
        logmsg("=====没有费用的基础订单号"+row.order_base_no)
    }
    return error_message;
}
//提单重复的邮件发送
actions.tm_bg_mcs_click = function($,namespace, request, response) {
    var rows = request.body.selectedRows==null?request.body.aux.rows:request.body.selectedRows;
    logmsg("========测试第二次点击")
    logmsg("====rows"+common.toJson(rows))
    var update_list=common.arrayList()
    rows.forEach(function (row) {
        var item=$.queryService.select("tm_order_base_query").eq("order_base_no",row.order_base_no).find()
        row.send_email=item.send_email
        row.jmt_file=item.jmt_file
        if (row.send_email=="1"){
            var list=common.arrayList()
            list.add(row)
            var updateMjtPanel=common.hashMap()
            updateMjtPanel.put("total_count",row.total_count)
            updateMjtPanel.put("total_weight",row.total_weight)
            updateMjtPanel.put("jmt_file",row.jmt_file)
            updateMjtPanel.put("total_volume",row.total_volume)
            var image_code=common.isNullOrEmpty(updateMjtPanel.jmt_file)?null:updateMjtPanel.jmt_file.substring(updateMjtPanel.jmt_file.indexOf("=")+1)
            logmsg("====重新发邮件的image_code"+image_code)
            //common.sendEmailToGuAndWorkGroup($,list,updateMjtPanel,image_code,row.push_cms,true)
            row.send_email="0"
            update_list.add(row)
        }
    })
    //发送邮件之后更新发送邮件标识去除
    logmsg("=====要更新的基础订单信息为"+common.toJson(update_list))
    if (update_list.length){
        $.queryService.batchUpdate("tm_order_base",update_list,"send_email");
    }

}
//点击提单信息回传
actions.tm_loading_bill_return = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var list=common.arrayList()
    rows.forEach(function (row) {
        if (common.isNullOrEmpty(row.bl_no)){
            //throw '基础订单id为['+row.order_base_xid+']的提单号为空,不能执行此操作'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_loading_bill_return.bl_no_is_empty", [row.order_base_no], "默认内容");

        }else if(common.isNullOrEmpty(row.booking_no)){
            //throw '基础订单id为['+row.order_base_xid+']的订舱号为空,不能执行此操作'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_loading_bill_return.booking_no_is_empty", [row.order_base_no], "默认内容");
        }
        list.add(row)
        common.checkFileCorrection($,row.image_group)
    })
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    var errmsg=''
    try {
        //调用提单信息回传接口
        adapterProtocolService.outputs(null, "blInformationReturn", list);
    } catch (e) {
        errmsg=e.toString().substring(e.toString().indexOf(":")+1)
    }
    if (common.isNullOrEmpty(errmsg)){
        response.code = "none";
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_customs_declaration_info_sync.success")
    }else{
        response.message = errmsg
        response.messageType = 'error'
    }

}

//点击提单柜号信息同步按钮
actions.tm_bl_lot_info_sync = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var ob_id_list=common.arrayList()
    rows.forEach(function (item){
        ob_id_list.add(item.id)
    })
    var ob_line_list = $.queryService.select("tm_order_base_line_query").in("order_base_id",ob_id_list).findAll();
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    var errmsg=''
    try {
        //调用提单柜号信息同步接口
        adapterProtocolService.outputs(null, "bl_lot_info_to_cms", ob_line_list);
    } catch (e) {
        errmsg=e
    }
    if (common.isNullOrEmpty(errmsg)){
        response.code = "none";
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_customs_declaration_info_sync.success")
    }else{
        response.message = errmsg
        response.messageType = 'error'
    }

}
/**
 * 亿海蓝海运发布订阅
 * 订阅成功后更新是否订阅，订阅时间，query_id，同时将信息同步至船期中
 */
actions.tmElaneOceanSubscribe = function($, namespace, request, response){
    var rows = request.body.selectedRows;
    //调用发布订阅公共方法
    var updateList=common.tmElaneOceanSubscribeCommon($,rows)
    //response.message = StringUtils.format("发布订阅：%d 条，成功：%d 条", rows.length, updateList.length);
    response.message = "发布订阅:"+rows.length+" 条,成功:"+updateList.length+" 条"
}
/**
 * 亿海蓝海运发布订阅接口公共方法
 * 订阅成功后更新是否订阅，订阅时间，query_id
 */
common.tmElaneOceanSubscribeCommon=function ($,rows) {
    var updateList = common.arrayList();

    var ob_id_list=common.arrayList();
    // 数据校验
    for(var i = 0; i < rows.length; i++){
        var row = rows[i];
        if(common.isNullOrEmpty(row.shipowner)){
            //throw "选中数据中存在船公司为空,不能进行订阅"
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tmElaneOceanSubscribeCommon.shipowner_is_empty");
        }
        if(common.isNullOrEmpty(row.bl_no || row.booking_no)){
            //throw "选中数据中存在提单号和订舱号为空,不能进行订阅"
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tmElaneOceanSubscribeCommon.bl_no_or_booking_no_empty");

        }
    }

    rows.forEach(function(row){
        var subscribeParams = common.hashMap();

        var vessel = $.queryService.select("md_vessel_by_shipowner_name").eq("name", row.shipowner).findAll();// 船公司
        // 优先使用提单
        if(row.bl_no){
            subscribeParams.put("TraceNo", row.bl_no);
            subscribeParams.put("RouteType", "BL");
        }else{
            subscribeParams.put("TraceNo", row.booking_no);
            subscribeParams.put("RouteType", "BKG");
        }
        var data_map=common.hashMap()
        data_map.put("shipmentId",subscribeParams.TraceNo)
        subscribeParams.put("data", data_map);
        subscribeParams.put("SCAC", vessel.size()>0?vessel[0].basic__sou1:null);
        subscribeParams.put("POLCode",row.portofl__port_code)
        subscribeParams.put("PODCode", row.portofd__port_code)
        subscribeParams.put("RequestId", row.order_base_no);
        subscribeParams.put("bargePolCode", row.sour__code);
        subscribeParams.put("fndCode", row.dest__code);
        subscribeParams.put("userId", null);


        //海运订阅接口协议调用
        logmsg("====海运订阅接口接口入参为====="+common.toJson(subscribeParams))
        var subscribeResult = $.getSpringBean("AdapterProtocolService").output(null, "elane_ocean_subscribe", subscribeParams);
        subscribeResult = JSON.parse(subscribeResult);
        logmsg("====海运订阅接口接口返回参数为====="+common.toJson(subscribeResult))
        if(subscribeResult.state == "100" || subscribeResult.state == "209"){
            ob_id_list.add(row.id)
            row.whether_subscribed = 1;
            row.subscription_date = common.now();
            row.query_id = subscribeResult.queryId;

            // 添加船公司id，起运港xid，目的港xid
            row.put("shipowner", row.shipowner);
            row.put("port_of_departure_name", row.portofl__name);
            row.put("port_of_destination_name", row.portofd__name);
            updateList.add(row);
        }else{
            throw subscribeResult.message
        }

    })
    logmsg("===========船期信息为"+common.toJson(updateList))
    if(updateList.length){
         //增加返回值-船期id，用于存入基础订单上
         updateList = common.tmOrderBaseInsertShipSchedule($, updateList);// 同步保存至船期
        $.queryService.batchUpdate("tm_order_base", updateList, "whether_subscribed", "subscription_date", "query_id", "ship_schedule_id");
    }
    logmsg("===========订阅成功的基础订单id为"+common.toJson(ob_id_list))
    if(ob_id_list.size()>0){
        //根据基础订单id更新对应海运段运单的订阅标识
        $.queryService.createUpdate("tm_shipment").in("order_base_id",ob_id_list).in("shipment_type","3,5,6,7").set("whether_subscribed","1").update()
    }
    return updateList
}
/**
 * 基础订单订阅后同步更新
 * @param {*} $
 * @param {*} oceanSubscribes
 */
common.tmOrderBaseInsertShipSchedule = function($, oceanSubscribes){
    oceanSubscribes.forEach(function(row){
        var shipSchedule = common.hashMap();
        var map = common.hashMap();
        // 船公司xid,起运港，目的港均有值
        if(row.shipowner && row.port_of_departure_name && row.port_of_destination_name){
            // 2023-03-20 gaoyang 增加返回值-船期id，用于存入基础订单上
            var sql = "select id from tri_tm_ship_schedule where shipowner = '"+ row.shipowner +"' and port_of_departure_name = '"+ row.port_of_departure_name +"' and port_of_destination_name = '"+ row.port_of_destination_name +"'";
            var list = $.queryService.jdbcTemplate.queryForList(sql);
            if(list.size() <= 0){
                shipSchedule.put("shipowner", row.shipowner);
                shipSchedule.put("port_of_departure_name", row.port_of_departure_name);
                shipSchedule.put("port_of_destination_name", row.port_of_destination_name);
                shipSchedule.put("scac", row.SCAC);
                shipSchedule.put("port_of_departure_code", row.portofl__port_code);
                shipSchedule.put("port_of_destination_code", row.portofd__port_code);
                shipSchedule.put("execute_bu", 'CMBU');
                $.queryService.insert("tm_ship_schedule", shipSchedule);
                row.put("ship_schedule_id",shipSchedule.id);
            }else {
                row.put("ship_schedule_id",list[0].id);
            }
        }
    })
    return oceanSubscribes;
}

/**
 * 亿海蓝海运取消订阅
 * 没有收到节点信息之前都可以取消订阅
 */
actions.tmElaneOceanSubscribeCancel = function($, namespace, request, response){
    var rows = request.body.selectedRows;
    var id_list=common.arrayList()
    rows.forEach(function (item){
        id_list.add(item.id)
    })
    //查询是否存在节点
    var node_list=$.queryService.select("tm_bl_event").in("order_base_id",id_list).eq("data_source","elane").findAll("id")
    if(node_list.size()>0){
        //存在亿海蓝节点不能取消订阅
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmElaneOceanSubscribeCancel.exsit_elane_node");
    }
    var map=common.hashMap()
    var message="";
    rows.forEach(function (item){
        map.put("queryId",item.query_id)
        //调用取消订阅接口
        var subscribeResult = $.getSpringBean("AdapterProtocolService").output(null, "elane_ocean_subscribe_cancel", map);
        subscribeResult = JSON.parse(subscribeResult);
        if (subscribeResult.state==100){
            //取消订阅成功,更新基础订单上的订阅信息
            $.queryService.createUpdate("tm_order_base").eq("id",item.id).set("whether_subscribed","0").set("subscription_date",null).set("query_id",null).set("query_url",null).update();
        }else{
            message+=item.order_base_no+subscribeResult.msg+";"
        }
    })
    if(common.isNullOrEmpty(message)){
        response.code = "none";
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tmElaneOceanSubscribeCancel.subscribe_cancel_success");
    }else{
        response.message = message;
        response.code = "error";
    }

}
/**
 * 亿海蓝单票地图
 * queryid来源于订单订阅时返回的数据
 */
actions.tmGetElaneOceanMap = function($, namespace, request, response){
    var row = request.body.selectedRows[0]
    row=$.queryService.select("tm_order_base").eq("id",row.id).find()
    var url=row.query_url
    if(common.isNullOrEmpty(row.query_url)){
        var map=common.hashMap()
        map.put("pageType",1)
        map.put("queryId",row.query_id)
        //调用获取单票地图接口
        var subscribeResult = $.getSpringBean("AdapterProtocolService").output(null, "elane_ocean_map", map);
        subscribeResult = JSON.parse(subscribeResult);
        if(subscribeResult.status=='0'){
            //获取成功
            url=subscribeResult.data
            row.query_url=subscribeResult.data
            $.queryService.update("tm_order_base", row, "query_url")
        }else{
            throw subscribeResult.msg
        }
    }
    response.code = "open";
    response.data = {
        url: url
    }
}
/**
 * 亿海蓝海运看板
 */
actions.tmGetElaneDashBoardMap = function($, namespace, request, response){
    var url= common.get_preference($,'elane.ocean_dashboard', '')
    if(common.isNullOrEmpty(url)){
        //重新获取一次
        var map=common.hashMap()
        map.put("pageType",0)
        var subscribeResult = $.getSpringBean("AdapterProtocolService").output(null, "elane_ocean_dashboard", map);
        subscribeResult = JSON.parse(subscribeResult);
        if(subscribeResult.status=='0'){
            //获取成功
            url=subscribeResult.data
            $.queryService.createUpdate("preference").set("value",subscribeResult.data).eq("key", "elane.ocean_dashboard").update();
        }else{
            throw subscribeResult.msg
        }
    }
    response.code = "open";
    response.data = {
        url: url
    }
}
// eta修改超过三天预警邮件
common.tmOverseaEtaChangeEmailSend = function($,data,ob_id_list,shipment_id_list) {
    var set = new java.util.HashSet();
    var work_group_list = new java.util.HashSet();
    var logwireHost = common.get_preference($,'LogwireHost', '');    // 1、构造excel数据
    // 1.1、如果data有数据，则直接使用data作为excel数据集，否则则根据ob_gid和ship_gid分别查询基础订单或运单的报警情况
    if (_isNullOrEmpty(data) || data.length <= 0) {
        data = common.arrayList();
        if (!_isNullOrEmpty(ob_id_list) && ob_id_list.length > 0) {
            // 基础订单gid有值，则查询基础订单ETA的报警情况
            // 基础订单报警情况，需要根据船期修改记录查询最近两条记录的ETA，是否相差3天判断
            // I、查询船期修改记录
            for (var i = 0; i < ob_id_list.length; i++) {
                var ob_id = ob_id_list[i];
                var ob_sql = "select ob.order_base_no as order_base_no,ob.opi_number as opi_number,nvl2(ob.carrier,ob.carrier,'') as carrier,ob.bl_no as bl_no,ob.shipowner as shipowner,ob.m_vsl_voy as m_vsl_voy,(ob.etd + 1/3) as etd,(ob.actual_sail_time + 1/3) as atd,(ob.eta + 1/3) as eta,(a.eta + 1/3) as origin_eta,ob.customer,ob.terminal_customer,ob.port_of_source_location_name as portofl,ob.port_of_dest_location_name as portofd from tri_tm_shipping_date_log a left join tri_tm_order_base ob on ob.id = a.order_base_id where ob.id = '"+ ob_id +"' order by a.insert_date desc";
                logmsg("================ob_sql===========" + ob_sql)
                var ob_list = $.queryService.jdbcTemplate.queryForList(ob_sql);
                logmsg("================ob_list===========" + ob_list)
                if (ob_list.size() > 1) {
                    // II、有两条记录才判断和处理
                    logmsg("================ob_list[1].eta===========" + ob_list[1].eta)
                    logmsg("================ob_list[1].origin_eta===========" + ob_list[1].origin_eta)
                    var date_check = ((new Date(ob_list[1].eta).getTime() - new Date(ob_list[1].origin_eta).getTime())/(1000*24*60*60)).toFixed(4);
                    logmsg("================date_check===========" + date_check)
                    if (date_check <= -3 || date_check >= 3) {
                        // III、记录data
                        data.add(ob_list[1]);
                        // IV、记录发起该单订舱委托的人员用户id
                        var booking_user_sql = "select insert_user from tri_tm_bl_event where order_base_id = '"+ ob_id +"' and bl_event_code = 'booking_commission' order by insert_date desc";
                        logmsg("==========booking_user_sql=========");
                        var booking_user = $.queryService.jdbcTemplate.queryForList(booking_user_sql);
                        if (booking_user.size() > 0) {
                            set.add(booking_user[0].insert_user);
                        }
                    }
                }
            }
        }else if (!_isNullOrEmpty(shipment_id_list) && shipment_id_list.length > 0) {
            // 基础订单gid无值，运单gid有值，则查询运单ETA的报警情况
            // 运单报警情况，需要根据新ETA和原ETA判断，是否相差三天，报警后更新原ETA字段值为新ETA
            // I、根据运单号查询对应的eta时间以及原始eta时间，且相差大于三天的
            var ship_gid_str = '';
            for (var i = 0; i < shipment_id_list.length; i++) {
                var ship_id = shipment_id_list[i];
                if (i == 0) {
                    ship_gid_str = "'" + ship_id + "'";
                }else {
                    ship_gid_str = ship_gid_str + ",'" + ship_id + "'";
                }
            }
            var ship_sql = "select nvl2(ship.order_base_no,ship.order_base_no,'') as order_base_no,ship.pi_no as opi_number,ship.carrier as carrier,ship.bl_no as bl_no,nvl2(ship.shipowner,ship.shipowner,'') as shipowner,ship.m_vsl_voy as m_vsl_voy,(ship.m_etd + 1/3) as etd,(ship.m_atd + 1/3) as atd,(ship.last_eta + 1/3) as origin_eta,(ship.m_eta + 1/3) as eta,orr.port_of_source_location_name as portofl,orr.port_of_dest_location_name as portofd,orr.customer_name as customer from tri_tm_shipment ship left join tri_tm_order_release orr on orr.id = ship.order_release_id where ship.id in ("+ ship_gid_str +") and abs(nvl2(to_number(to_date(to_char(ship.m_eta,'yyyy-mm-dd hh24:mi:ss'),'yyyy-mm-dd hh24:mi:ss') - to_date(to_char(ship.last_eta,'yyyy-mm-dd hh24:mi:ss'),'yyyy-mm-dd hh24:mi:ss')),round(to_number(to_date(to_char(ship.m_eta,'yyyy-mm-dd hh24:mi:ss'),'yyyy-mm-dd hh24:mi:ss') - to_date(to_char(ship.last_eta,'yyyy-mm-dd hh24:mi:ss'),'yyyy-mm-dd hh24:mi:ss')),2),0)) >= 3";
            var ship_list = $.queryService.jdbcTemplate.queryForList(ship_sql);
            if (ship_list.size() > 0) {
                // II、有数据，则根据提单号去重，同一提单号仅取其中一条
                var map_group_by_bl = common.hashMap();
                for (var i = 0; i < ship_list.length; i++) {
                    var bl_no = ship_list[i].bl_no;
                    if (!map_group_by_bl[bl_no]) {
                        map_group_by_bl[bl_no] = ship_list[i];
                    }
                }
                // III、记录至data数据集中
                for (var key in map_group_by_bl) {
                    data.add(map_group_by_bl.get(key));
                }
                // IV、记录发起该单订舱委托的人员用户id
                var booking_user_sql = "select insert_user,log_work_group from tri_tm_shipment where id in (" + "select id from tri_tm_shipment where id in (" + ship_gid_str + ") and abs(nvl2(to_number(to_date(to_char(m_eta,'yyyy-mm-dd hh24:mi:ss'),'yyyy-mm-dd hh24:mi:ss') - to_date(to_char(last_eta,'yyyy-mm-dd hh24:mi:ss'),'yyyy-mm-dd hh24:mi:ss')),round(to_number(to_date(to_char(m_eta,'yyyy-mm-dd hh24:mi:ss'),'yyyy-mm-dd hh24:mi:ss') - to_date(to_char(last_eta,'yyyy-mm-dd hh24:mi:ss'),'yyyy-mm-dd hh24:mi:ss')),2),0)) >= 3 " + ") group by insert_user,log_work_group";
                logmsg("==========booking_user_sql=========" + booking_user_sql);
                var booking_user = $.queryService.jdbcTemplate.queryForList(booking_user_sql);
                logmsg("==========booking_user=========" + booking_user);
                for (var k = 0; k < booking_user.length; k++) {
                    set.add(booking_user[k].insert_user);
                    if (!_isNullOrEmpty(booking_user[k].log_work_group)) {
                        work_group_list.add(booking_user[k].log_work_group);
                    }
                }
                logmsg("==========set1=========" + set);
                logmsg("==========work_group_list1=========" + work_group_list);
            }
        } else {
            throw '程序出错，无数据，请联系管理员处理'
        }
    }
    if (data.length > 0) {
        // 230524 gaoyang 获取项目名拼接字符串，用于文件名和邮件主题
        var customer_name = '';
        var customer_name_hashset=new java.util.HashSet()
        for (var k = 0; k < data.length; k++) {
            var data_customer = _isNullOrEmpty(data[k].customer) ? (_isNullOrEmpty(data[k].terminal_customer) ? '' : data[k].terminal_customer) : data[k].customer;
            if (data_customer == '') {
                continue;
            }else {
                /*if (customer_name == '') {
                  customer_name = data_customer;
                }else {
                  customer_name = customer_name + '/' + data_customer
                }*/
                customer_name_hashset.add(data_customer)
            }
        }
        if (customer_name_hashset.size()>0){
            customer_name=customer_name_hashset.toString().replace("[","").replace("]","").replaceAll(",","/")
        }
        // 2、构造邮件
        // 2.1、标题
        var title=(customer_name == '') ? "船期延迟提醒邮件" : ("船期延迟提醒邮件-"+customer_name);
        // 2.2、正文
        var content=(customer_name == '') ? "船期延迟提醒邮件" : ("船期延迟提醒邮件-"+customer_name);
        // content = content + "<table cellspacing='0' cellpadding='0' border='1px'><tr><th>基础订单号</th><th>销售区域</th><th>销售类型</th><th>客户名称</th><th>合同PI</th><th>物流工作组</th><th>贸易条款</th><th>起运港</th><th>目的港</th><th>要求ETA</th><th>要求ETD</th><th>要求免箱期</th><th>委托货代</th><th>明细行号</th><th>LotNo</th><th>CTR</th><th>Type</th><th>Power</th><th>Qty</th><th>发货地名称</th><th>发货省份</th><th>发货城市</th><th>发货详细地址</th><th>发货联系人</th><th>发货联系人电话</th></tr>"
        // for (var k = 0; k < data.length; k++) {
        //   content = content + "<tr><td>"+ data[k].order_base_xid +"</td><td>"+ data[k].sales_area +"</td><td>"+ data[k].channel +"</td><td>"+ data[k].customer +"</td><td>"+ data[k].pi_number +"</td><td>"+ data[k].log_work_group +"</td><td>"+ data[k].inco_term_gid +"</td><td>"+ data[k].s_port +"</td><td>"+ data[k].d_port +"</td><td>"+ data[k].require_etd +"</td><td>"+ data[k].require_eta +"</td><td>"+ data[k].destination_port_free_date +"</td><td>"+ data[k].servprov_xid +"</td><td>"+ data[k].order_base_line_xid +"</td><td>"+ data[k].lot_no +"</td><td>"+ data[k].ctr +"</td><td>"+ data[k].type +"</td><td>"+ data[k].power +"</td><td>"+ data[k].qty +"</td><td>"+ data[k].location_xid +"</td><td>"+ data[k].province_code +"</td><td>"+ data[k].city +"</td><td>"+ data[k].description +"</td><td>"+ data[k].attribute2 +"</td><td>"+ data[k].attribute3 +"</td></tr>";
        // }
        // content = content + "</table>"
        // content = content + "谢谢！"

        // 2.3、邮箱列表
        var emailList = common.arrayList();//接收邮箱列表

        // emailList.add("ian.gao@greaconsulting.com");//gaoyang
        logmsg("==========set2=========" + set);
        logmsg("==========work_group_list2=========" + work_group_list);
        if (work_group_list.size() > 0) {
            var work_group_list1 = common.arrayList();
            work_group_list.forEach(function(setr){
                work_group_list1.add(setr)
            })
            var work_group_emails = $.queryService.select("md_organization_with_user_query").in("working_group_sub_name",work_group_list1).findAll();
            if(work_group_emails.size()>0){
                work_group_emails.forEach(function (work_email){
                    emailList.add(work_email.user__email);
                })
            }
        }else {
            if (set.size() > 0) {
                var set1 = common.arrayList();
                set.forEach(function(setr){
                    set1.add(setr)
                })
                var user_email_list = $.queryService.select("user").in("user_gid",set1).findAll();
                if (user_email_list.size() <= 0) {
                    throw '未查询到收件人'+ set1 +'的邮箱,请先进行维护';
                }else {
                    for (var k = 0; k < user_email_list.length; k++) {
                        emailList.add(user_email_list[k].email);
                    }
                }
            }else {
                throw '未查询到收件人，请刷新后重试'
            }
        }
        logmsg("emailList=============" + emailList);
        var emailFinalList = common.getFinalEmailList(emailList);
        var file_return = common.tmOverseaEtaChangeEmail($,data);
        var file_list=common.arrayList()
        var document = new Document(file_return.filename,file_return.outstream.toByteArray(), "application/vnd.ms-excel");
        var code1 = $.documentService.save(document)
        file_list.add(code1)
        // var fileName = "船期延迟提醒邮件.xls"
        //var fileName= ((customer_name == '') ? "船期延迟提醒邮件.xls" : ("船期延迟提醒邮件-"+customer_name+".xls"));
        var fileName= ((customer_name == '') ? "船期延迟提醒邮件.xls" : ("船期延迟提醒邮件-"+common.formatDateTime(common.now(), "yyyy-MM-dd")+".xls"));
        if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0) {
            // title="船期延迟提醒邮件(测试)";
            // fileName = "船期延迟提醒邮件(测试).xls"
            title = title + "(测试)";
            //fileName=((customer_name == '') ? "船期延迟提醒邮件.xls" : ("船期延迟提醒邮件-"+customer_name+"(测试).xls"));
            fileName=((customer_name == '') ? "船期延迟提醒邮件.xls" : ("船期延迟提醒邮件-"+common.formatDateTime(common.now(), "yyyy-MM-dd")+"(测试).xls"));
            var email_list=common.arrayList()
            email_list.add('dade.dong@greaconsulting.com')
            email_list.add('ian.gao@logwirecloud.com')
            messageEmailService.send(title, content,email_list, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }else{
            messageEmailService.send(title, content, emailFinalList, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }

    }
}
/*异步发货通知反馈接口*/
tasks.shipping_advice_transport_feedback_task = function ($, taskContext, args) {
    var rows=args[0]
    var order_base_id=args[1]
    var ship_event_code=args[2]
    var paraname=args[3]
    var paravalue=args[4]
    logmsg("=======发货通知反馈进来的参数"+common.toJson(rows))
    try {
        common.tm_shipping_advice_transport_feedback_send($, rows, order_base_id, ship_event_code, paraname,paravalue);
    } catch (e) {
        logmsg("发货通知反馈接口报错为"+e)
    }
}
//赋值运输订单上的按票计费标识字段
common.set_rate_bs=function ($,order_base_no){
    var or_list = $.queryService.select("tm_order_release").eq("order_base_no",order_base_no).findAll("is_rate_bs","id");
    var count=0
    if(or_list.size()>0){
        or_list.forEach(function (or){
            if(common.isNullOrEmpty(or.is_rate_bs) || or.is_rate_bs!='1'){
                count++
            }
        })
        if(count==or_list.length){
            $.queryService.createUpdate("tm_order_release").eq("id",or_list[0].id).set("is_rate_bs","1").update()
        }
    }

}

//基础订单明细-导入件毛体
actions.tm_order_base_search_line_export_ac = function($,namespace, request, response) {
    var rows = request.body.selectedRows
    var wrong_delivery = common.arrayList();
    logmsg("=======件毛体数据为=======" + common.toJson(rows));

    if (_isNullOrEmpty(rows)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.no_data");
    }
    var ob_no_list=common.arrayList()
    var ob_no_set_list=new java.util.HashSet();
    var ob_line_list=common.arrayList()
    var check_map=common.hashMap()
    for (var i = 0; i < rows.length; i++) {
        var header = rows[i].header;
        var order_base_line_no = header.order_base_line_no;
        var gd_no = header.gd_no;
        var net_weight = header.net_weight;
        var volume = header.volume;
        var quantity = header.quantity;
        var gd_nos=$.queryService.select("tm_order_base_line").eq("order_base_line_no",order_base_line_no).findAll("gd_no")
        if(gd_nos.size()>0){
            var confirm_shipment_count=$.queryService.select("tm_shipment_line_with_sp").eq("order_base_line_no",order_base_line_no).findAll();
            if(confirm_shipment_count.size()>=0){
                confirm_shipment_count.forEach(function (confirm){
                    if(confirm.sp__confirm_status=="CONFIRMED"){
                        throw "该订单"+header.order_base_line_no+"对应的运单["+confirm.sp__shipment_no+"]已确认,不能修改件毛体,请先取消确认";
                    }else if(confirm.sp__confirm_status=="CLOSED"){
                        //对应的运单已关闭 需要判断是否生成结算单
                        var st_count=$.queryService.select("tm_settlement").eq("shipment_no",confirm.sp__shipment_no).count()
                        if(st_count>0){
                            throw "该订单"+header.order_base_line_no+"已生成结算单,不能修改件毛体,请先将结算单["+confirm.sp__shipment_no+"]退回至承运商";
                        }
                    }
                })
            }
            if(common.isNullOrEmpty(net_weight) || net_weight<=0){
                throw '毛重不能为空'
            }
            common.checkRepeatGdNo($,order_base_line_no,gd_no,check_map)
            if(common.isNullOrEmpty(gd_nos[0].gd_no) || gd_no!=gd_nos[0].gd_no){
                $.queryService.createUpdate("tm_order_base_line").eq("order_base_line_no",order_base_line_no)
                    .set("gd_no",gd_no)
                    .set("net_weight",net_weight)
                    .set("volume",volume)
                    .set("quantity",quantity)
                    .set("bg_cms","0")
                    .set("feedback_status",null)
                    .set("feedback_time",null)
                    .update()
            }else{
                $.queryService.createUpdate("tm_order_base_line").eq("order_base_line_no",order_base_line_no)
                    .set("gd_no",gd_no)
                    .set("net_weight",net_weight)
                    .set("volume",volume)
                    .set("quantity",quantity)
                    .update()
            }
            //更新对应的运输订单明细和运单明细
            $.queryService.createUpdate("tm_order_release_line").eq("order_base_line_no",order_base_line_no)
                .set("gd_no",gd_no)
                .set("net_weight",net_weight)
                .set("volume",volume)
                .set("quantity",quantity)
                .update()
            $.queryService.createUpdate("tm_shipment_line").eq("order_base_line_no",order_base_line_no)
                .set("gd_no",gd_no)
                .set("net_weight",net_weight)
                .set("volume",volume)
                .set("quantity",quantity)
                .update()
            //添加基础订单号
            ob_no_set_list.add(order_base_line_no.split("-")[0])
            ob_line_list.add(header)
        }

    }
    ob_no_set_list.forEach(function (ob){
        ob_no_list.add(ob)
    })
    if(ob_no_list.size()>0){
        //修改
        var ob_list=$.queryService.select("tm_order_base_query").in("order_base_no",ob_no_list).findAll("id","feedback_status","order_base_no")
        //重新计算基础订单上的总重量体积
        common.calculateOrderBaseWeightVolume($,ob_list)
        //触发接口
        var satis_ob_list=$.queryService.select("tm_shipment").in("order_base_no",ob_no_list).findAll("order_base_no")
        ob_no_list.clear()
        if(satis_ob_list.size()>0){
            satis_ob_list.forEach(function (satis){
                ob_no_list.add(satis.order_base_no)
            })
        }
        if(ob_no_list.size()>0){
            //表示已经生成运单,可以报关同步
            var push_ob_list=$.queryService.select("tm_order_base_query").in("order_base_no",ob_no_list).findAll()
            push_ob_list.forEach(function (row) {
                var list=common.arrayList()
                //校验必填项
                var necessary=common.tm_check_customs_declaration_info($,row)
                var flag=true
                if (!common.isNullOrEmpty(necessary)){
                    flag=false
                }
                //校验是否有运单并且生成费用
                list.add(row)
                try {
                    if (flag){
                        var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
                        //调用报关信息同步接口
                        var ob_lines=$.queryService.select("tm_order_base_line_query").eq("order_base_id",row.id).findAll()
                        var result=adapterProtocolService.outputs(null, "blInformationSync", ob_lines);
                        var err_message=JSON.parse(result).ErrorMessage
                        var split_list=err_message.replaceAll("\\s*","").split(";")
                        logmsg("====返回的数量为"+split_list.length)
                        var success_gd_no_list=common.arrayList()
                        for (var i = 0; i < split_list.length; i++) {
                            if(!common.isNullOrEmpty(split_list[i])){
                                split_list[i]=split_list[i].replaceAll("\\s*","")
                                if(split_list[i].indexOf("成功")>=0){
                                    success_gd_no_list.add(split_list[i].substring(0,split_list[i].indexOf(":")))
                                }
                            }
                        }
                        logmsg("====成功的关单号为"+success_gd_no_list)
                        if(success_gd_no_list.size()>0){
                            //报关同步成功可以发送邮件
                            common.tmSendEmailToGuAndWorkGroup($,list,success_gd_no_list)
                            //然后触发提单柜号信息同步接口
                            try {
                                //调用提单柜号信息同步接口
                                var success_gd_nos=$.queryService.select("tm_order_base_line_query").in("gd_no",success_gd_no_list).findAll()
                                adapterProtocolService.outputs(null, "bl_lot_info_to_cms", success_gd_nos);
                            } catch (e) {
                                logmsg("=====提单柜号信息同步报错"+e)
                            }
                        }




                    }
                } catch (e) {
                    logmsg("====导入件毛体报关同步报错为"+e)
                }
            })

        }
        //common.tmSendEmailToGuAndWorkGroup($,list,updateMjtPanel,image_code,row.push_cms,true,null,null,remark)
    }
    // 返回信息
    if (wrong_delivery.length <= 0) {
        response.code = 'none';
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.import_success")
    }
}
//ESBU国际基础订单发放校验公共方法
common.tmObSeaCheckToReleaseESbu = function($,tmOrderBaseDataBase,tmOrderBaseLines,check_map,type_check_map){

    //1.4、校验预计提货时间是否填写
    if (_isNullOrEmpty(tmOrderBaseDataBase.early_pickup_date)) {
        //基础订单[{0}]未填写预计提货时间
        var args=[tmOrderBaseDataBase.order_base_no]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoEarlyPickDate", args, "默认内容");
    }

    //1.5、订单类型校验


    //1.6、贸易条款-仅非空校验
    if (common.isNullOrEmpty(tmOrderBaseDataBase.inco_term)) {
        //基础订单[{0}]的贸易条款不能为空
        var args=[tmOrderBaseDataBase.order_base_no]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoIncoTerm", args, "默认内容");
    }



    //2、基础订单明细校验
    for (var k = 0; k < tmOrderBaseLines.length; k++) {
        //2.0、数据有效性校验
        if(tmOrderBaseLines[k].scp_deleted=="Y"){
            throw "基础订单明细：["+tmOrderBaseLines[k].order_base_line_no+"]已有删除标识,不能发放"
        }
        if (common.isNullOrEmpty(tmOrderBaseLines[k].unreleased_qty)) {
            throw '基础订单明细：['+ tmOrderBaseLines[k].order_base_line_no +']未填写发放数量';
        }else if (tmOrderBaseLines[k].unreleased_qty <= 0) {
            throw '基础订单明细：['+ tmOrderBaseLines[k].order_base_line_no +']填写的发放数量不能小于或等于0';
        }
        var tmOrderBaseDataBaseLineCheck = $.queryService.select("tm_order_base_line").eq("id",tmOrderBaseLines[k].id).find();
        if (common.isNullOrEmptyNew(tmOrderBaseDataBaseLineCheck) || tmOrderBaseDataBaseLineCheck.version != tmOrderBaseLines[k].version) {
            throw '基础订单明细['+ tmOrderBaseLines[k].order_base_line_no +']已被他人更新，请刷新后重试'
        }



        //2.4、始发地/目的地/起运港/目的港----去除有效性校验？
        if (common.isNullOrEmpty(tmOrderBaseLines[k].source_location_id)) {
            //'始发地不能为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkTmOrderBaseLineNoSourceLoc");
        }
        // if(common.is_field_exist($,tmOrderBaseLines[k].source_location_gid,"始发地")){
        //   throw '始发地'+tmOrderBaseLines[k].source_location_gid+'不存在或已停用'
        // }
        if (common.isNullOrEmpty(tmOrderBaseLines[k].dest_location_id)) {
            //'目的地不能为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkTmOrderBaseLineNoDestLoc");
        }

    }

    //3、匹配成本中心
    // 根据销售区域或EFLOW号，找到对应的成本中心
    var cost_center = '';
    var sales_area_check_list = common.arrayList();
    if (!check_map.sales_area) {
        var sql = "select sou1,sou2,des from tri_md_base_data where query_type='SALE_ZONE_TO_COST_CENTER' and sou1 is not null group by sou1,sou2,des order by sou2";
        check_map.sales_area = $.queryService.jdbcTemplate.queryForList(sql);
    }
    sales_area_check_list = check_map.sales_area;
    var check_sales_area_to_center = true;
    for (var k = 0; k < sales_area_check_list.length; k++) {
        if (sales_area_check_list[k].sou1 == tmOrderBaseDataBase.sales_area) {
            if (common.isNullOrEmpty(sales_area_check_list[k].sou2)) {
                check_sales_area_to_center = false;
                cost_center = sales_area_check_list[k].des;
            }else {
                if (sales_area_check_list[k].sou2 == tmOrderBaseDataBase.channel) {
                    // sou2不为空时
                    check_sales_area_to_center = false;
                    cost_center = sales_area_check_list[k].des;
                    break;
                }
            }
        }
    }
    var returnMap = common.hashMap()
    returnMap.put("cost_center",cost_center)
    return returnMap;
}
//重新计算基础订单上的总重量体积
common.calculateOrderBaseWeightVolume=function ($,ob_list,check){
    var ob_id_list=common.arrayList()
    if(ob_list.size()>0){
        ob_list.forEach(function (ob_item){
            ob_id_list.add(ob_item.id)
        })
        var obl_list= $.queryService.select("tm_order_base_line_query").in("order_base_id",ob_id_list).findAll()
        obl_list.forEach(function (obl){
            if(common.isNullOrEmpty(check)){
                if( obl.feedback_status=='放行' || obl.feedback_status=='已使用台账' || obl.feedback_status=='查验'){
                    throw "该订单"+obl.ob__order_base_no+"处于"+obl.feedback_status+"状态,不能修改件毛体,如需修改请联系关务人员";
                }
            }
        })
        logmsg("=====基础订单明细为"+common.toJson(obl_list))
        var ob_map = obl_list.stream().collect(Collectors.groupingBy(function (item) {
            return item.order_base_id==null?"":item.order_base_id
        }));
        ob_map.forEach(function (key,list){
            logmsg("====分组的key为"+key)
            //根据基础订单号分组,统计总重量总体积
            var total_weight=0
            var total_volume=0
            var total_count=0
            list.forEach(function (item1){
                total_weight+=common.isNullOrEmpty(item1.net_weight)?0:parseFloat(item1.net_weight)
                total_volume+=common.isNullOrEmpty(item1.volume)?0:parseFloat(item1.volume)
                total_count+=common.isNullOrEmpty(item1.quantity)?0:parseFloat(item1.quantity)
            })
            $.queryService.createUpdate("tm_order_base").eq("id",key)
                .set("total_weight",total_weight)
                .set("total_volume",total_volume)
                .set("total_count",total_count)
                .set("zx_user",$.userName)
                .update()
        })
    }
}
//箱型箱量信息--打开panel
actions.tm_box_quantity_open_panel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    var datas=$.queryService.select("tm_box_volume_line").eq("order_base_id",row.id).findAll()
    var count=1;
    datas.forEach(function (item) {
        item.put("_TX_CODE","I")
        item.put("seq_id",count)
        count++
    })
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'box_quantity_data',
        'value': {
            rows: datas
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'box_quantity_data.showDialog',
        'rawEventData': 'data'
    }))
}

//更新箱型箱量
actions.tm_box_quantity_dataSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var box_quantity_data= aux.box_quantity_data.rows
    var order_base_id=aux.rows[0].id
    //先删除箱型箱量再进行插入
    $.queryService.delete("tm_box_volume_line").eq("order_base_id",order_base_id).execute()
    var insert_list=common.arrayList()
    var total_ctr=0
    box_quantity_data.forEach(function (bq) {
        var inser_map=common.hashMap(
            "container_quantity",bq.container_quantity,
            "container_mode",bq.container_mode,
            "order_base_id",order_base_id,
            "order_base_no",aux.rows[0].order_base_no
        )
        total_ctr+=parseInt(bq.container_quantity)
        insert_list.add(inser_map)
    })
    $.queryService.batchInsert("tm_box_volume_line", insert_list)
    //更新到基础订单上
    $.queryService.createUpdate("tm_order_base").eq("id",order_base_id).set("ctr", total_ctr).update()
    response.code = "none";
    response.message = "更新成功";
}
//基础订单-批量更新件毛体
actions.tmOblBatchUpdateJmt = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("=====勾选明细数据为"+common.toJson(rows))
    var ob_no_list=common.arrayList()
    var ob_no_set_list=new java.util.HashSet();
    var check_map=common.hashMap()
    rows.forEach(function (row){
        if(row.feedback_status=='放行' || row.feedback_status=='已使用台账' || row.feedback_status=='查验'){
            throw "该订单"+row.order_base_line_no+"处于"+row.feedback_status+"状态,不能修改件毛体,如需修改请联系关务人员";
        }
        var gd_nos=$.queryService.select("tm_order_base_line").eq("id",row.id).findAll();
        if(gd_nos.size()>0){
            if(common.isNullOrEmpty(gd_nos[0].gd_no) || row.gd_no!=gd_nos[0].gd_no){
                row.bg_cms="0"
                row.feedback_status=null
                row.feedback_time=null
            }
            ob_no_set_list.add(row.ob__order_base_no)
        }else{
            throw "该订单"+row.order_base_line_no+"已被删除或更改,请刷新重试";
        }
        var confirm_shipment_count=$.queryService.select("tm_shipment_line_with_sp").eq("order_base_line_no",row.order_base_line_no).findAll();
        if(confirm_shipment_count.size()>=0){
            confirm_shipment_count.forEach(function (confirm){
                if(confirm.sp__confirm_status=="CONFIRMED"){
                    throw "该订单"+row.order_base_line_no+"对应的运单["+confirm.sp__shipment_no+"]已确认,不能修改件毛体,请先取消确认";
                }else if(confirm.sp__confirm_status=="CLOSED"){
                    //对应的运单已关闭 需要判断是否生成结算单
                    var st_count=$.queryService.select("tm_settlement").eq("shipment_no",confirm.sp__shipment_no).count()
                    if(st_count>0){
                        throw "该订单"+row.order_base_line_no+"已生成结算单,不能修改件毛体,请先将结算单["+confirm.sp__shipment_no+"]退回至承运商";
                    }
                }
            })
        }
        if(common.isNullOrEmpty(row.net_weight) || row.net_weight<=0){
            throw '毛重不能为空'
        }
        common.checkRepeatGdNo($,row.order_base_line_no,row.gd_no,check_map)
        //更新对应的运输订单明细和运单明细
        $.queryService.createUpdate("tm_order_release_line").eq("order_base_line_no",row.order_base_line_no)
            .set("gd_no",row.gd_no)
            .set("net_weight",row.net_weight)
            .set("volume",row.volume)
            .set("quantity",row.quantity)
            .update()
        $.queryService.createUpdate("tm_shipment_line").eq("order_base_line_no",row.order_base_line_no)
            .set("gd_no",row.gd_no)
            .set("net_weight",row.net_weight)
            .set("volume",row.volume)
            .set("quantity",row.quantity)
            .update()
    })
    ob_no_set_list.forEach(function (ob){
        ob_no_list.add(ob)
    })
    $.queryService.batchUpdate("tm_order_base_line",rows,"gd_no","net_weight","volume","quantity","bg_cms","feedback_time","feedback_status");
    var ob_list=$.queryService.select("tm_order_base_query").in("order_base_no",ob_no_list).findAll("id","feedback_status","order_base_no")
    //重新计算基础订单上的总重量体积
    common.calculateOrderBaseWeightVolume($,ob_list,'不触发')
    //触发接口
    var satis_ob_list=$.queryService.select("tm_shipment").in("order_base_no",ob_no_list).findAll("order_base_no")
    ob_no_list.clear()
    if(satis_ob_list.size()>0){
        satis_ob_list.forEach(function (satis){
            ob_no_list.add(satis.order_base_no)
        })
    }
    if(ob_no_list.size()>0){
        //表示已经生成运单,可以报关同步
        var push_ob_list=$.queryService.select("tm_order_base_query").in("order_base_no",ob_no_list).findAll()
        push_ob_list.forEach(function (row) {
            var list=common.arrayList()
            //校验必填项
            var necessary=common.tm_check_customs_declaration_info($,row)
            var flag=true
            if (!common.isNullOrEmpty(necessary)){
                flag=false
            }
            //校验是否有运单并且生成费用
            list.add(row)
            try {
                if (flag){
                    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
                    var ob_lines=$.queryService.select("tm_order_base_line_query").eq("order_base_id",row.id).findAll()
                    var result=adapterProtocolService.outputs(null, "blInformationSync", ob_lines);
                    var err_message=JSON.parse(result).ErrorMessage
                    var split_list=err_message.replaceAll("\\s*","").split(";")
                    logmsg("====返回的数量为"+split_list.length)
                    var success_gd_no_list=common.arrayList()
                    for (var i = 0; i < split_list.length; i++) {
                        if(!common.isNullOrEmpty(split_list[i])){
                            split_list[i]=split_list[i].replaceAll("\\s*","")
                            if(split_list[i].indexOf("成功")>=0){
                                success_gd_no_list.add(split_list[i].substring(0,split_list[i].indexOf(":")))
                            }
                        }
                    }
                    logmsg("====成功的关单号为"+success_gd_no_list)
                    if(success_gd_no_list.size()>0){
                        //报关同步成功可以发送邮件
                        common.tmSendEmailToGuAndWorkGroup($,list,success_gd_no_list)
                        //然后触发提单柜号信息同步接口
                        try {
                            //调用提单柜号信息同步接口
                            var success_gd_nos=$.queryService.select("tm_order_base_line_query").in("gd_no",success_gd_no_list).findAll()
                            adapterProtocolService.outputs(null, "bl_lot_info_to_cms", success_gd_nos);
                        } catch (e) {
                            logmsg("=====提单柜号信息同步报错"+e)
                        }
                    }
                }
            } catch (e) {
                logmsg("====导入件毛体报关同步报错为"+e)
            }
        })

    }
    response.code = "none";
    response.message = "更新成功";
}


//基础订单-批量更新件毛体(不触发邮件接口)
actions.tmOblBatchUpdateJmtNoInEmail = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("=====勾选明细数据为"+common.toJson(rows))
    var ob_no_list=common.arrayList()
    var ob_no_set_list=new java.util.HashSet();
    var check_map=common.hashMap()
    rows.forEach(function (row){
        ob_no_set_list.add(row.ob__order_base_no)
        var gd_nos=$.queryService.select("tm_order_base_line").eq("id",row.id).findAll("gd_no");
        if(gd_nos.size()>0){
            if(common.isNullOrEmpty(gd_nos[0].gd_no) || row.gd_no!=gd_nos[0].gd_no){
                row.bg_cms="0"
            }
        }else{
            throw "该订单"+row.order_base_line_no+"已被删除或更改,请刷新重试";
        }
        var confirm_shipment_count=$.queryService.select("tm_shipment_line_with_sp").eq("order_base_line_no",row.order_base_line_no).findAll();
        if(confirm_shipment_count.size()>=0){
            confirm_shipment_count.forEach(function (confirm){
                if(confirm.sp__confirm_status=="CONFIRMED"){
                    throw "该订单"+row.order_base_line_no+"对应的运单["+confirm.sp__shipment_no+"]已确认,不能修改件毛体,请先取消确认";
                }else if(confirm.sp__confirm_status=="CLOSED"){
                    //对应的运单已关闭 需要判断是否生成结算单
                    var st_count=$.queryService.select("tm_settlement").eq("shipment_no",confirm.sp__shipment_no).count()
                    if(st_count>0){
                        throw "该订单"+row.order_base_line_no+"已生成结算单,不能修改件毛体,请先将结算单["+confirm.sp__shipment_no+"]退回至承运商";
                    }
                }
            })
        }
        common.checkRepeatGdNo($,row.order_base_line_no,row.gd_no,check_map)
        //更新对应的运输订单明细和运单明细
        $.queryService.createUpdate("tm_order_release_line").eq("order_base_line_no",row.order_base_line_no)
            .set("gd_no",row.gd_no)
            .set("net_weight",row.net_weight)
            .set("volume",row.volume)
            .set("quantity",row.quantity)
            .update()
        $.queryService.createUpdate("tm_shipment_line").eq("order_base_line_no",row.order_base_line_no)
            .set("gd_no",row.gd_no)
            .set("net_weight",row.net_weight)
            .set("volume",row.volume)
            .set("quantity",row.quantity)
            .update()
    })
    ob_no_set_list.forEach(function (ob){
        ob_no_list.add(ob)
    })
    $.queryService.batchUpdate("tm_order_base_line",rows,"gd_no","net_weight","volume","quantity","bg_cms");
    var ob_list=$.queryService.select("tm_order_base_query").in("order_base_no",ob_no_list).findAll("id","feedback_status","order_base_no")
    //重新计算基础订单上的总重量体积
    common.calculateOrderBaseWeightVolume($,ob_list,"不触发")
    response.code = "none";
    response.message = "更新成功";
}
//基础订单明细--生成国内调拨发货通知
actions.create_transfer_inland_sp = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg("=========rows=========" + rows);
  logmsg("=========aux=========" + aux);
  var dest_location_id = aux.dest_location_id;
  var dest_location_name = aux.dest_location_name;
  var dest_location_province = aux.dest_location_province;
  var dest_location_city = aux.dest_location_city;
  var dest_location_description = aux.dest_location_description;
  var log_work_group = aux.log_work_group;
  var transfer_inland_user = aux.transfer_inland_user;
  var new_ac_set = aux.new_ac_set;

  //1、基础校验
  if (rows.length <= 0) {
    throw '请勾选至少一条数据操作'
  }
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].order_base_id != rows[0].order_base_id) {
      throw '请勾选一条基础订单下的明细数据进行操作，当前勾选基础订单为['+ rows[i].order_base_no +']['+ rows[0].order_base_no +']'
    }
  }

  var orderBaseData = $.queryService.select("tm_order_base").eq("id", rows[0].order_base_id).find();
  if (common.isNullOrEmpty(orderBaseData)) {
    throw '出错，未找到对应基础订单信息'
  }

  if (common.isNullOrEmpty(dest_location_id)) {
    throw '出错，请重新选择收货地'
  }else {
    var locCheckList = $.queryService.select("md_location").eq("id", dest_location_id).findAll();
    if (locCheckList.length <= 0) {
      throw '出错，请重新选择收货地'
    }else {
      if (locCheckList[0].name != dest_location_name) {
        throw '出错，请重新选择收货地'
      }else {

      }
    }
  }

  if (common.isNullOrEmpty(log_work_group)) {
    throw '请选择物流工作组'
  }else {
    var logWorkGroupCheckList = $.queryService.select("md_org_workinggroupsub_query").eq("code", log_work_group).findAll();
    if (logWorkGroupCheckList.length <= 0) {
      throw '出错，请选择正确的物流工作组'
    }
  }

  if (common.isNullOrEmpty(transfer_inland_user)) {
    throw '请选择物流操作人'
  }else {
    var check_transfer_inland_user_sql = "select t.user_xid,t.user_gid,t.common_name from tri_user t where (t.user_gid in (select a.user_gid from tri_user_role_grant a where a.role_gid = 'DEFAULT.CMBU_INLAND_LOGISTICS') or t.default_role_gid = 'DEFAULT.CMBU_INLAND_LOGISTICS') and t.user_gid = '"+ transfer_inland_user +"'";
    logmsg("==============check_transfer_inland_user_sql=========" + check_transfer_inland_user_sql)
    var check_transfer_inland_user_list = $.queryService.jdbcTemplate.queryForList(check_transfer_inland_user_sql)
    if (check_transfer_inland_user_list.length <= 0) {
      throw '出错，请选择正确的物流操作人'
    }
  }

  if (common.isNullOrEmpty(new_ac_set)) {
    //throw '请选择账套'
  }else {
    var logWorkGroupCheckList = $.queryService.select("md_clearing_company_query").eq("code", new_ac_set).findAll();
    if (logWorkGroupCheckList.length <= 0) {
      throw '出错，请选择正确的账套'
    }
  }
  //2、构造发货通知头信息
  var nowDate = common.getNewDayToDayStrForInsert(new Date());
  var scpShppingAdviceHead = common.hashMap();
  var shipping_advice_refer_id = $.businessNumberService.generateByCode("shipping_advice_refer_id");
  scpShppingAdviceHead.put("shipping_advice_refer_id", shipping_advice_refer_id);
  scpShppingAdviceHead.put("order_type", "国内组件");
  scpShppingAdviceHead.put("business_type", "调拨业务");
  scpShppingAdviceHead.put("execute_bu", "CMBU");//执行BU

  scpShppingAdviceHead.put("order_base_id", orderBaseData.id);
  scpShppingAdviceHead.put("order_base_no", orderBaseData.order_base_no);
  scpShppingAdviceHead.put("rr_quarter", orderBaseData.rr_quarter);//销售确认季度
  scpShppingAdviceHead.put("channel", orderBaseData.channel);//销售类型
  scpShppingAdviceHead.put("region", orderBaseData.region);//region
  scpShppingAdviceHead.put("pi_number", orderBaseData.pi_number);//合同PI
  scpShppingAdviceHead.put("create_date", nowDate);//通知创建日期
  scpShppingAdviceHead.put("sales_area", orderBaseData.sales_area);//销售区域
  scpShppingAdviceHead.put("area_sub_no", orderBaseData.area_sub_no);//区域细分
  scpShppingAdviceHead.put("salesman_responsible_area", orderBaseData.salesman_responsible_area);//销售员负责区域
  scpShppingAdviceHead.put("customer", orderBaseData.customer);//客户名称
  scpShppingAdviceHead.put("terminal_customer", orderBaseData.terminal_customer);//终端客户
  // scpShppingAdviceHead.put("transport_mode", orderBaseData.transport_mode);//运输方式
  scpShppingAdviceHead.put("plan_arrange_date", orderBaseData.plan_arrange_date);//计划放货日期
  scpShppingAdviceHead.put("saler", orderBaseData.saler);//销售员
  scpShppingAdviceHead.put("log_work_group", aux.log_work_group);//物流工作组
  scpShppingAdviceHead.put("transfer_inland_user", aux.transfer_inland_user);//物流操作人
  scpShppingAdviceHead.put("data_source", "TMS");//数据来源
  scpShppingAdviceHead.put("inco_term", orderBaseData.inco_term);
  scpShppingAdviceHead.put("customer_inco_term", orderBaseData.customer_inco_term);
  scpShppingAdviceHead.put("release_batch", orderBaseData.release_batch);//发货批次
  scpShppingAdviceHead.put("remark", aux.remark);//发货批次
  $.queryService.insert("tm_scp_shipping_advice", scpShppingAdviceHead)

  var power = 0;
  var qty = 0;
  var free_qty = 0;
  //3、构造发货通知明细信息
  var scpShippingAdviceLineList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    var scpShippingAdviceLine = common.hashMap();
    scpShippingAdviceLine.put("shipping_advice_id", scpShppingAdviceHead.id);//发货通知ID
    scpShippingAdviceLine.put("shipping_advice_refer_id", shipping_advice_refer_id);//发货通知行号
    scpShippingAdviceLine.put("shipping_advice_no", scpShppingAdviceHead.shipping_advice_no);//发货通知单号

    var shipping_advice_line_no = shipping_advice_refer_id + '-' + common.PrefixInteger((i+1),5);
    scpShippingAdviceLine.put("shipping_advice_line_no", shipping_advice_line_no);//发货通知行号
    scpShippingAdviceLine.put("data_source", "TMS");//数据来源
    scpShippingAdviceLine.put("execute_bu", "CMBU");//执行BU
    scpShippingAdviceLine.put("order_base_line_id", rows[i].id);
    scpShippingAdviceLine.put("order_base_line_no", rows[i].order_base_line_no);
    scpShippingAdviceLine.put("reservoir_area_id", rows[i].reservoir_area_id);//库区(发货地)
    scpShippingAdviceLine.put("reservoir_area_code", rows[i].reservoir_area_code);//库区(发货地)
    scpShippingAdviceLine.put("reservoir_area", rows[i].reservoir_area);//库区(发货地)
    scpShippingAdviceLine.put("product_name", rows[i].product_name);//产品
    scpShippingAdviceLine.put("product_id", rows[i].product_id);//产品
    scpShippingAdviceLine.put("product_code", rows[i].product_code);//产品
    scpShippingAdviceLine.put("power", rows[i].power);//功率
    scpShippingAdviceLine.put("qty", common.isNullOrEmpty(rows[i].qty) ? 0 : rows[i].qty);//数量
    scpShippingAdviceLine.put("unreleased_qty", common.isNullOrEmpty(rows[i].qty) ? 0 : rows[i].qty);//数量
    scpShippingAdviceLine.put("released_qty", 0);//数量
    scpShippingAdviceLine.put("pallets", common.isNullOrEmpty(rows[i].pallets) ? 0 : rows[i].pallets);//托盘数
    scpShippingAdviceLine.put("unreleased_pallets", common.isNullOrEmpty(rows[i].pallets) ? 0 : rows[i].pallets);//托盘数
    scpShippingAdviceLine.put("released_pallets", 0);//托盘数
    scpShippingAdviceLine.put("lot_no", rows[i].lot_no);//柜号
    scpShippingAdviceLine.put("gpi_no", rows[i].gpi_no);//GPI
    scpShippingAdviceLine.put("free_qty", common.isNullOrEmpty(rows[i].free_qty) ? 0 : rows[i].free_qty);//免费片数
    scpShippingAdviceLine.put("ac_set", aux.new_ac_set);//账套
    scpShippingAdviceLine.put("inco_term", orderBaseData.inco_term);
    scpShippingAdviceLine.put("customer_inco_term", orderBaseData.customer_inco_term);
    scpShippingAdviceLine.put("actual_source_location", rows[i].actual_source_location);//实际发货区域
    scpShippingAdviceLine.put("busbar", rows[i].busbar);//busbar
    scpShippingAdviceLine.put("color", rows[i].color);//color
    scpShippingAdviceLine.put("current_grading", rows[i].current_grading);//电流分档
    scpShippingAdviceLine.put("terminal", rows[i].terminal);//端子
    scpShippingAdviceLine.put("pcs_source", rows[i].pcs_source);//片源
    scpShippingAdviceLine.put("remark", rows[i].remark);//备注
    scpShippingAdviceLine.put("inbound_pi", rows[i].inbound_pi);//入区PI
    scpShippingAdviceLine.put("total_w", rows[i].total_w);//Vol(W)
    scpShippingAdviceLine.put("qty_per_pallet", rows[i].qty_per_pallet);//每托片数(单托数量)
    scpShippingAdviceLine.put("package", rows[i].package);//大小包装
    scpShippingAdviceLine.put("customer_pi_number", rows[i].customer_pi_number);//Customer PI No.
    scpShippingAdviceLine.put("port_of_dest_location_id", rows[i].port_of_dest_location_id);//目的港ID
    scpShippingAdviceLine.put("port_of_dest_location_name", rows[i].port_of_dest_location_name);//到货港名称
    scpShippingAdviceLine.put("dest_location_id", aux.dest_location_id);//目的地ID
    scpShippingAdviceLine.put("dest_location_name", aux.dest_location_name);//目的地名称
    scpShippingAdviceLine.put("dest_location_province", aux.dest_location_province);//目的地名称
    scpShippingAdviceLine.put("dest_location_city", aux.dest_location_city);//目的地名称
    scpShippingAdviceLine.put("dest_location_detail", aux.dest_location_description);//目的地名称
    scpShippingAdviceLine.put("ori_receiving_warehouse", rows[i].ori_receiving_warehouse);//原始收货仓库
    scpShippingAdviceLine.put("out_so", rows[i].out_so);//外部SO
    scpShippingAdviceLine.put("out_so_line_no", rows[i].out_so_line_no);//外部SO行号
    scpShippingAdviceLine.put("so", rows[i].so);//内部SO
    scpShippingAdviceLine.put("so_line_no", rows[i].so_line_no);//SO行号
    scpShippingAdviceLine.put("sales_path", rows[i].sales_route);//交易路径
    scpShippingAdviceLine.put("acid", rows[i].acid);//埃及海关要求
    scpShippingAdviceLine.put("fob", rows[i].fob);//FOB代理
    scpShippingAdviceLine.put("required_delivery_date", rows[i].required_delivery_date);//要求交货日期
    scpShippingAdviceLine.put("max_model", rows[i].max_model);//最大车型
    scpShippingAdviceLine.put("arrival_quantity", rows[i].arrival_quantity);//每天到货量
    scpShippingAdviceLine.put("is_mixed", rows[i].is_mixed);//能否混装
    scpShippingAdviceLine.put("bonded_status", rows[i].bonded_status);//保税状态
    scpShippingAdviceLine.put("release_batch", rows[i].release_batch);//发货批次
    scpShippingAdviceLine.put("cell_supplier", rows[i].cell_supplier);//电池供应商
    scpShippingAdviceLine.put("supplier_name", rows[i].supplier_name);//供应商
    scpShippingAdviceLine.put("sizes", rows[i].sizes);//尺寸
    scpShippingAdviceLine.put("weight", rows[i].weight);//重量

    power = power + (scpShippingAdviceLine.power * scpShippingAdviceLine.qty);
    qty = qty + parseInt(scpShippingAdviceLine.qty);
    free_qty = free_qty + parseInt(scpShippingAdviceLine.free_qty);
    scpShippingAdviceLineList.add(scpShippingAdviceLine);
    //回写基础订单明细的调拨库区
    $.queryService.createUpdate("tm_order_base_line").set("transfer_reservoir_area",aux.dest_location_name).eq("id",rows[i].id).update();
  }
  if (scpShippingAdviceLineList.length > 0) {
    $.queryService.batchInsert("tm_scp_shipping_advice_line", scpShippingAdviceLineList)
  }
  var total_mw = power/1000000;
  scpShppingAdviceHead.put("power", power)
  scpShppingAdviceHead.put("qty", qty)
  scpShppingAdviceHead.put("free_qty", free_qty)
  scpShppingAdviceHead.put("total_mw", total_mw)
  $.queryService.update("tm_scp_shipping_advice", scpShppingAdviceHead, "power", "qty", "free_qty", "total_mw");

  //调用发送邮箱方法
  var email_list=common.arrayList()
  var user_list=common.arrayList()
  user_list.add(aux.transfer_inland_user)//物流创建人
  user_list.add($.userName)//发起人
  var userData = $.queryService.select("user").in("user_gid", user_list).findAll("email");
    userData.forEach(function (uer){
        if(!common.isNullOrEmpty(uer.email)){
            email_list.add(uer.email)
        }
  })
  common.send_transfer_scp_email($,scpShppingAdviceHead,scpShippingAdviceLineList,email_list,'新增')
  response.code = "none";
  response.message = "操作成功";
}
//校验文件名正确性
common.checkFileCorrection=function ($,image_group){
    logmsg("=====image_group的值为"+image_group)
    var files = image_group.split('|');
    // 多个文件，则用|隔开
    for (var j = 0; j < files.length; j++) {
        // 对于每个文件字符串
        var fileStr = files[j];
        // 找到最后一个=的位置
        var lastEqualIndex = fileStr.lastIndexOf('=');

        // 如果存在=，则取最后一个=前面的值，否则取整个字符串
        var filename = lastEqualIndex !== -1 ? fileStr.substring(0, lastEqualIndex) : fileStr;
        var invalidChars = /[?/\\<>:"*|、？ =]/;

        // 检查文件名是否包含特殊字符或为空
        if (invalidChars.test(filename) || filename === "") {
            throw '上传的文件名称包含空格=等特殊字符,请修改文件名重新上传'
        }
    }
}
//基础订单-报关信息同步按钮触发
actions.tm_customs_declaration_info_sync_no_email = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var error_message=''
    rows.forEach(function (row) {
        //校验必填项
        var necessary=common.tm_check_customs_declaration_info($,row)
        var list=common.arrayList()
        var flag=true
        if (!common.isNullOrEmpty(necessary)){
            error_message+=necessary
            flag=false
        }
        //校验是否有运单并且生成费用
        //var shipment_list=$.queryService.select("tm_shipment").eq("order_base_no",row.order_base_no).findAll();
        var sql="select id from tri_tm_shipment where order_base_no='"+row.order_base_no+"'";
        var shipment_list=$.getQueryService().getJdbcTemplate().queryForList(sql)
        if(shipment_list.length<=0){
            //error_message+='基础订单ID为'+row.order_base_xid+'的订单未生成运单,不能同步报关信息;'
            error_message+=$.getProject().getMessageSourceAccessor().getMessage("response.tm_customs_declaration_info_sync.no_shipment", [row.order_base_no], "默认内容");
            flag=false
        }
        list.add(row)
        try {
            if (flag){
                var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
                var ob_lines=$.queryService.select("tm_order_base_line_query").eq("order_base_id",row.id).findAll()
                //根据关单号分组,分组发送邮件接口
                var line_map = ob_lines.stream().collect(Collectors.groupingBy(function (row) {
                    return row.gd_no==null?"":row.gd_no
                }));
                line_map.forEach(function (key,gd_no_list){
                    if(!common.isNullOrEmpty(key)){
                        //调用报关信息同步接口
                        var result=adapterProtocolService.outputs(null, "blInformationSync", gd_no_list);
                    }else{
                        var obl_no_list=common.arrayList()
                        gd_no_list.forEach(function (item){
                            obl_no_list.add(item.order_base_line_no)
                        })
                        error_message+=obl_no_list+"关单号为空,请检查"
                    }
                })


            }
        } catch (e) {
            //error_message=e.toString().substring(e.toString().indexOf(":")+1)
            error_message+=e.toString()
        }
    })
    logmsg("===========message为"+error_message)
    if (common.isNullOrEmpty(error_message)){
        response.code = "none";
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_customs_declaration_info_sync.success")
    }else{
        response.message = error_message
        response.messageType = 'error'
    }

}



//基础订单明细--拆分明细
actions.obl_split = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg("=========rows=========" + rows);
  logmsg("=========aux=========" + aux);
  var obl_split_mode = aux.obl_split_mode;//拆分方式
  var obl_split_qty = aux.obl_split_qty;//拆分数量

  //1、基础校验
  if (rows.length != 1) {
    throw '请勾选一条数据进行拆分操作'
  }else {
    if (!common.isNullOrEmpty(rows[0].lot_no)) {
      throw '仅能拆分无柜号的明细数据'
    }
  }

  var orderBaseData = $.queryService.select("tm_order_base").eq("id", rows[0].order_base_id).find();
  if (common.isNullOrEmpty(orderBaseData)) {
    throw '出错，未找到对应基础订单信息'
  }
  var orderBaseLineData = $.queryService.select("tm_order_base_line").eq("id", rows[0].id).find();
  if (common.isNullOrEmpty(orderBaseLineData)) {
    throw '出错，未找到对应基础订单明细信息'
  }
  var unreleased_qty = common.isNullOrEmpty(orderBaseLineData.unreleased_qty) ? 0 : orderBaseLineData.unreleased_qty;
  var released_qty = common.isNullOrEmpty(orderBaseLineData.released_qty) ? 0 : orderBaseLineData.released_qty;
  if (common.isNullOrEmpty(unreleased_qty) || unreleased_qty <= 0) {
    throw '基础订单明细['+ orderBaseLineData.order_base_line_no +']无可拆分的未发放数量'
  }
  if (obl_split_qty <= 0) {
    throw '拆分数量['+ obl_split_qty +']不可小于或等于0'
  }
  if (obl_split_qty >= unreleased_qty) {
    throw '拆分数量['+ obl_split_qty +']不可大于或等于未发放数量['+ unreleased_qty +']'
  }

  //2、按两种模式分别处理
  var insertMap = common.hashMap();
  for (var key in orderBaseLineData) {
    insertMap.put(key, orderBaseLineData.get(key));
  }
  var number = $.queryService.select("tm_order_base_line").eq("order_base_id",rows[0].order_base_id).count();
  var order_base_no = orderBaseData.order_base_no;
  if (obl_split_mode == 'average') {
    //2.1、平均分配
    //a、检查可拆分几条新明细
    var multiple = unreleased_qty/obl_split_qty;
    var multiple_ceil = Math.ceil(unreleased_qty/obl_split_qty);
    var multiple_floor = Math.floor(unreleased_qty/obl_split_qty);
    logmsg("=========multiple=========" + multiple);
    logmsg("=========multiple_ceil=========" + multiple_ceil);
    logmsg("=========multiple_floor=========" + multiple_floor);
    if (multiple == multiple_floor) {
      //若能整除，则新条数-1
      multiple_floor = multiple_floor - 1;
    }
    //b、循环构建数据
    logmsg("=========unreleased_qty=========" + unreleased_qty);
    for (var i = 0; i < multiple_floor; i++) {
      logmsg("=========order_base_no=========" + order_base_no);
      var order_base_line_no = order_base_no + '-' + common.PrefixInteger(number+1,5);
      logmsg("=========order_base_line_no====1=====" + order_base_line_no);
      order_base_line_no=common.get_final_order_base_line_no($,order_base_line_no,order_base_no,number)
      logmsg("=========order_base_line_no====2=====" + order_base_line_no);
      insertMap.id = null;
      insertMap.order_base_line_no = order_base_line_no;
      insertMap.qty = obl_split_qty;
      insertMap.unreleased_qty = obl_split_qty
      insertMap.released_qty = 0
      insertMap.pallets = 0;
      insertMap.unreleased_pallets = 0
      insertMap.released_pallets = 0
      unreleased_qty = unreleased_qty - obl_split_qty;
      $.queryService.insert("tm_order_base_line", insertMap);
      number++;
    }
    //c、调整原始明细的数量
    var new_unreleased_qty = parseInt(unreleased_qty);
    var new_qty = parseInt(unreleased_qty)+parseInt(released_qty);
    logmsg("=========new_unreleased_qty=========" + new_unreleased_qty);
    logmsg("=========new_qty=========" + new_qty);
    if (new_unreleased_qty < 0) {
      throw '出错，请刷新后重试'
    }
    $.queryService.createUpdate("tm_order_base_line").eq("id", orderBaseLineData.id).set("unreleased_qty", new_unreleased_qty).set("qty", new_qty).update();
  }else if (obl_split_mode == 'single') {
    //2.2、单次拆分
    //a、直接构建数据生成新明细insertMap.id = null;
    var order_base_line_no = order_base_no + '-' + common.PrefixInteger(number+1,5);
    order_base_line_no=common.get_final_order_base_line_no($,order_base_line_no,order_base_no,number)
    insertMap.id = null;
    insertMap.order_base_line_no = order_base_line_no;
    insertMap.qty = obl_split_qty;
    insertMap.unreleased_qty = obl_split_qty
    insertMap.released_qty = 0
    insertMap.pallets = 0;
    insertMap.unreleased_pallets = 0
    insertMap.released_pallets = 0
    $.queryService.insert("tm_order_base_line", insertMap);
    //b、调整原始明细的数量
    var new_unreleased_qty = unreleased_qty - obl_split_qty;
    var new_qty = parseInt(new_unreleased_qty)+parseInt(released_qty);
    $.queryService.createUpdate("tm_order_base_line").eq("id", orderBaseLineData.id).set("unreleased_qty", new_unreleased_qty).set("qty", new_qty).update();
  }else {
    throw '出错，未定义的拆分方式['+ obl_split_mode +']'
  }

  response.code = "none";
  response.message = "操作成功";
}


//基础订单明细-导入件毛体(不触发接口邮件)
actions.tm_order_base_search_line_export_ac_no_email = function($,namespace, request, response) {
    var rows = request.body.selectedRows
    var wrong_delivery = common.arrayList();
    logmsg("=======件毛体数据为=======" + common.toJson(rows));

    if (_isNullOrEmpty(rows)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.no_data");
    }
    var ob_no_list=common.arrayList()
    var ob_no_set_list=new java.util.HashSet();
    var ob_line_list=common.arrayList()
    var check_map=common.hashMap()
    for (var i = 0; i < rows.length; i++) {
        var header = rows[i].header;
        var order_base_line_no = header.order_base_line_no;
        var gd_no = header.gd_no;
        var net_weight = header.net_weight;
        var volume = header.volume;
        var quantity = header.quantity;
        var gd_nos=$.queryService.select("tm_order_base_line").eq("order_base_line_no",order_base_line_no).findAll("gd_no")
        if(gd_nos.size()>0){
            var confirm_shipment_count=$.queryService.select("tm_shipment_line_with_sp").eq("order_base_line_no",order_base_line_no).findAll();
            if(confirm_shipment_count.size()>=0){
                confirm_shipment_count.forEach(function (confirm){
                    if(confirm.sp__confirm_status=="CONFIRMED"){
                        throw "该订单"+row.order_base_line_no+"对应的运单["+confirm.sp__shipment_no+"]已确认,不能修改件毛体,请先取消确认";
                    }else if(confirm.sp__confirm_status=="CLOSED"){
                        //对应的运单已关闭 需要判断是否生成结算单
                        var st_count=$.queryService.select("tm_settlement").eq("shipment_no",confirm.sp__shipment_no).count()
                        if(st_count>0){
                            throw "该订单"+row.order_base_line_no+"已生成结算单,不能修改件毛体,请先将结算单["+confirm.sp__shipment_no+"]退回至承运商";
                        }
                    }
                })
            }
            common.checkRepeatGdNo($,order_base_line_no,gd_no,check_map)
            if(common.isNullOrEmpty(gd_nos[0].gd_no) || gd_no!=gd_nos[0].gd_no){
                $.queryService.createUpdate("tm_order_base_line").eq("order_base_line_no",order_base_line_no)
                    .set("gd_no",gd_no)
                    .set("net_weight",net_weight)
                    .set("volume",volume)
                    .set("quantity",quantity)
                    .set("bg_cms","0")
                    .update()
            }else{
                $.queryService.createUpdate("tm_order_base_line").eq("order_base_line_no",order_base_line_no)
                    .set("gd_no",gd_no)
                    .set("net_weight",net_weight)
                    .set("volume",volume)
                    .set("quantity",quantity)
                    .update()
            }
            //更新对应的运输订单明细和运单明细
            $.queryService.createUpdate("tm_order_release_line").eq("order_base_line_no",order_base_line_no)
                .set("gd_no",gd_no)
                .set("net_weight",net_weight)
                .set("volume",volume)
                .set("quantity",quantity)
                .update()
            $.queryService.createUpdate("tm_shipment_line").eq("order_base_line_no",order_base_line_no)
                .set("gd_no",gd_no)
                .set("net_weight",net_weight)
                .set("volume",volume)
                .set("quantity",quantity)
                .update()
            //添加基础订单号
            ob_no_set_list.add(order_base_line_no.split("-")[0])
            ob_line_list.add(header)
        }

    }
    ob_no_set_list.forEach(function (ob){
        ob_no_list.add(ob)
    })
    if(ob_no_list.size()>0){
        //修改
        var ob_list=$.queryService.select("tm_order_base_query").in("order_base_no",ob_no_list).findAll("id","feedback_status","order_base_no")
        //重新计算基础订单上的总重量体积
        common.calculateOrderBaseWeightVolume($,ob_list,'不触发')
    }
    // 返回信息
    if (wrong_delivery.length <= 0) {
        response.code = 'none';
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.import_success")
    }
}
//基础订单-提单文件上传打开panel
actions.tm_upload_loading_bill_open_panel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows.length==1?rows[0]:common.hashMap(
        "on_board_time",null,
        "bl_no",null,
        "booking_no",null,
        "hbl",null,
        "ams_no",null,
        "entry_ship_no",null
    )
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'uploadBillPanel',
        'value': row
    })
    response.appendData(common.arrayList({
        'rawEventName': 'uploadBillPanel.showDialog',
        'rawEventData': 'data'
    }))
}
/*发货通知修改目的港调用接口邮件异步接口*/
tasks.scp_change_port_of_dest_location_task = function ($, taskContext, args) {
    var order_base_id=args[0]
    var push_ob_list=$.queryService.select("tm_order_base_query").eq("id",order_base_id).findAll()

    var set=args[1]
    var change_message=set.toString().replace("[","").replace("]","")
    logmsg("===更新信息为"+change_message)
    //调用报关信息同步接口
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    var ob_lines=$.queryService.select("tm_order_base_line_query").eq("order_base_id",order_base_id).findAll()
    var result=adapterProtocolService.outputs(null, "blInformationSync", ob_lines);
    //判断message
    var err_message=JSON.parse(result).ErrorMessage
    var split_list=err_message.replaceAll("\\s*","").split(";")
    logmsg("====返回的数量为"+split_list.length)
    var success_gd_no_list=common.arrayList()
    for (var i = 0; i < split_list.length; i++) {
        if(!common.isNullOrEmpty(split_list[i])){
            split_list[i]=split_list[i].replaceAll("\\s*","")
            if(split_list[i].indexOf("成功")>=0){
                success_gd_no_list.add(split_list[i].substring(0,split_list[i].indexOf(":")))
            }
        }
    }
    logmsg("====成功的关单号为"+success_gd_no_list)
    if(success_gd_no_list.size()>0){
        //修改了目的港
        common.tmSendEmailToGuAndWorkGroup($,push_ob_list,success_gd_no_list,'修改船期',change_message)
    }
}
//基础订单换单备注打开panel
actions.obRemarkListOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    var datas=$.queryService.select("tm_order_base_remark").eq("order_base_id",row.id).orderBy("insert_date", true).findAll()
    var count=1;
    datas.forEach(function (item) {
        item.put("_TX_CODE","I")
        item.put("seq_id",count)
        count++
    })
    response.setCode('dataset')
    response.appendCode('raw_event')
    //国内运力登记
    response.appendData({
        'name': 'obRemarkData',
        'value': {
            rows: datas
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'obRemarkData.showDialog',
        'rawEventData': 'data'
    }))
}
// 基础订单换单备注确认按钮
actions.obRemarkDataSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var remarkList = aux.obRemarkData.rows;  //备注信息
    var rows = aux.rows   //勾选的基础订单
    logmsg("remarkList===========" + remarkList);

    if (rows.length <= 0) {
        throw '请勾选一条基础订单进行操作';
    }else if (rows.length > 1) {
        throw '请勾选一条基础订单进行操作';
    }

    var order_base_id = rows[0].id;
    var insertList = common.arrayList();
    var scp_onload_remark = "";

    remarkList.forEach(function (remark) {
        var insertMap = common.hashMap();
        insertMap.put("order_base_id",order_base_id)
        insertMap.put("scp_change_code",remark.scp_change_code)
        insertMap.put("remark",remark.remark)
        insertList.add(insertMap);

        scp_onload_remark = (scp_onload_remark == "") ? (remark.scp_change_code + ":" + remark.remark +";") : (scp_onload_remark + "\n\t" + (remark.scp_change_code + ":" + remark.remark) +";");
    })

    if (remarkList.length <= 0 || insertList.length > 0) {
        var delete_sql = "delete from tri_tm_order_base_remark where order_base_id = '"+ order_base_id +"'";
        logmsg("delete_sql===========" + delete_sql);
        $.queryService.jdbcTemplate.update(delete_sql)
    }
    if (insertList.length > 0) {
        $.queryService.batchInsert("tm_order_base_remark",insertList);
    }

    $.queryService.createUpdate("tm_order_base").eq("id",order_base_id).set("scp_onload_remark",scp_onload_remark).update();

    response.code = 'none';
    response.message = '操作成功'
}

//基础订单明细--取消国内调拨发货通知
actions.cancel_transfer_inland_sp = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    //1、基础校验
    if (rows.length <= 0) {
        throw '请勾选至少一条数据操作'
    }
    /*for (var i = 0; i < rows.length; i++) {
        if (rows[i].order_base_id != rows[0].order_base_id) {
            throw '请勾选一条基础订单下的明细数据进行操作，当前勾选基础订单为['+ rows[i].order_base_no +']['+ rows[0].order_base_no +']'
        }
    }*/

    var orderBaseData = $.queryService.select("tm_order_base").eq("id", rows[0].order_base_id).find();
    if (common.isNullOrEmpty(orderBaseData)) {
        throw '出错，未找到对应基础订单信息'
    }
    var obl_id_list=common.arrayList()
    rows.forEach(function (row){
        obl_id_list.add(row.id)
    })
    var spl_list=$.queryService.select("tm_scp_shipping_advice_line").in("order_base_line_id", obl_id_list).findAll();
    var scp_head_id_list=common.arrayList()
    if(spl_list.size()>0){
        spl_list.forEach(function (spl){
            scp_head_id_list.add(spl.shipping_advice_id)
        })
    }
    if(scp_head_id_list.size()>0){
        //查询发货通知的状态
        var count=$.queryService.select("tm_scp_shipping_advice").in("id", scp_head_id_list).in("status","partial_released,released").count();
        if(count>0){
            throw '存在发货通知已发放的单据,无法取消'
        }
        var scp_heads=$.queryService.select("tm_scp_shipping_advice").in("id", scp_head_id_list).findAll()
        scp_heads.forEach(function (head){
            var email_list=common.arrayList()
            var user_list=common.arrayList()
            user_list.add(head.transfer_inland_user)//物流创建人
            user_list.add(head.insert_user)//发起人
            var userData = $.queryService.select("user").in("user_gid", user_list).findAll("email");
            userData.forEach(function (uer){
                if(!common.isNullOrEmpty(uer.email)){
                    email_list.add(uer.email)
                }
            })
            /*var inland_emails=$.queryService.select("md_base_data").eq("query_type","国内物流运输").findAll()
            logmsg("=======查到的国内固定邮件为"+inland_emails)
            if(inland_emails.size()>0){
                inland_emails.forEach(function (email){
                    email_list.add(email.des)
                })
            }*/
            var lines=$.queryService.select("tm_scp_shipping_advice_line").eq("shipping_advice_id",head.id).findAll()
            common.send_transfer_scp_email($,head,lines,email_list,'取消')
        })
        //把对应的发货通知和明细删除，更新基础订单明细的调拨库区
        $.queryService.delete("tm_scp_shipping_advice").in("id", scp_head_id_list).execute()
        $.queryService.delete("tm_scp_shipping_advice_line").in("order_base_line_id", obl_id_list).execute();
        $.queryService.createUpdate("tm_order_base_line").in("id",obl_id_list).set("transfer_reservoir_area",null).update()
    }
    response.code = "none";
    response.message = "操作成功";
}
//支架基础订单-异常备注打开panel
actions.tbuObRemarkListOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    var datas=$.queryService.select("tbu_order_base_remark").eq("order_base_id",row.id).orderBy("insert_date", true).findAll()
    var count=1;
    datas.forEach(function (item) {
        item.put("_TX_CODE","I")
        item.put("seq_id",count)
        count++
    })
    response.setCode('dataset')
    response.appendCode('raw_event')
    //异常备注
    response.appendData({
        'name': 'obRemarkData',
        'value': {
            rows: datas
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'obRemarkData.showDialog',
        'rawEventData': 'data'
    }))
}
//tbu基础订单-异常备注
actions.tbuObRemarkDataSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var remarkList = aux.obRemarkData.rows;  //备注信息
    var rows = aux.rows   //勾选的基础订单
    logmsg("remarkList===========" + remarkList);

    if (rows.length <= 0) {
        throw '请勾选一条基础订单进行操作';
    }else if (rows.length > 1) {
        throw '请勾选一条基础订单进行操作';
    }

    var order_base_id = rows[0].id;
    var insertList = common.arrayList();
    var scp_onload_remark = "";
    var now_date_str= common.formatDateTime(common.now(), 'yyyy-MM-dd')
    var user = $.userName
    var user1 = user
    var user_num = $.queryService.select("choice").eq("category","user_id").eq("value",user).findAll()
    if(user_num.size()>0){
        var user1  = user_num[0].label
    }
    remarkList.forEach(function (remark) {
        var insertMap = common.hashMap();
        insertMap.put("order_base_id",order_base_id)
        insertMap.put("tbu_exception_remark_type",remark.tbu_exception_remark_type)
        insertMap.put("remark",remark.remark)
        insertList.add(insertMap);

        scp_onload_remark = (scp_onload_remark == "") ? (remark.tbu_exception_remark_type + "-"+now_date_str+" "+user1+  ":" + remark.remark +";") : (scp_onload_remark + "\n\t" + (remark.tbu_exception_remark_type + "-"+now_date_str+" "+user1+  ":" + remark.remark) +";");
    })

    if (remarkList.length <= 0 || insertList.length > 0) {
        var delete_sql = "delete from tri_tbu_order_base_remark where order_base_id = '"+ order_base_id +"'";
        logmsg("delete_sql===========" + delete_sql);
        $.queryService.jdbcTemplate.update(delete_sql)
    }
    if (insertList.length > 0) {
        $.queryService.batchInsert("tbu_order_base_remark",insertList);
    }

    $.queryService.createUpdate("tm_order_base").eq("id",order_base_id).set("exception_remark",scp_onload_remark).update();

    response.code = 'none';
    response.message = '操作成功'
}
//校验关单号是否在不同基础订单下
common.checkRepeatGdNo=function ($,order_base_line_no,gd_no,check_map){
   var ob_no=order_base_line_no.split("-")[0]
    if(!check_map[ob_no]){
        check_map[ob_no]={}
    }
   if(!check_map[ob_no][gd_no]){
       var sql="select order_base_line_no from tri_tm_order_base_line where gd_no='"+gd_no+"' and order_base_line_no not like '"+ob_no+"%'"
       logmsg("===============重复校验sql为============" + sql);
       var datas = $.queryService.jdbcTemplate.queryForList(sql);
       if(datas.size()>0){
           throw gd_no+"已存在于"+(datas[0].order_base_line_no).split("-")[0]+"下,请检查"
       }
       check_map[ob_no][gd_no]="1"
   }

}

//基础订单明细-导入加拼短单号
actions.tm_tbu_order_base_search_line_export_ac = function($,namespace, request, response) {
    var rows = request.body.selectedRows
    var wrong_delivery = common.arrayList();
    logmsg("=======报关单数据为=======" + common.toJson(rows));

    if (_isNullOrEmpty(rows)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.no_data");
    }
    var ob_no_list=common.arrayList()
    var ob_no_set_list=new java.util.HashSet();

    var ob_line_list=common.arrayList()
    var check_map=common.hashMap()
    for (var i = 0; i < rows.length; i++) {
        var header = rows[i].header;
        var pallet_number = header.pallet_number;
        logmsg("=======pallet_number=======" + pallet_number);
        var gd_no = header.gd_no;
        var gd_nos=$.queryService.select("tm_order_base_line").eq("pallet_number",pallet_number).findAll("gd_no")
        var order_base_line_no_list=$.queryService.select("tm_order_base_line").eq("pallet_number",pallet_number).findAll("order_base_line_no")
        var order_base_line_no=order_base_line_no_list[0].order_base_line_no
        logmsg("=======order_base_line_no=======" + order_base_line_no);
        if(gd_nos.size()>0){
            logmsg("=======11111=======");
            var confirm_shipment_count=$.queryService.select("tm_shipment_line_with_sp").eq("order_base_line_no",order_base_line_no).findAll();
            if(confirm_shipment_count.size()>=0){
                logmsg("=======22222=======");
                confirm_shipment_count.forEach(function (confirm){
                    if(confirm.sp__confirm_status=="CONFIRMED"){
                        throw "该订单"+header.order_base_line_no+"对应的运单["+confirm.sp__shipment_no+"]已确认,不能修改加拼关单号,请先取消确认";
                    }else if(confirm.sp__confirm_status=="CLOSED"){
                        //对应的运单已关闭 需要判断是否生成结算单
                        var st_count=$.queryService.select("tm_settlement").eq("shipment_no",confirm.sp__shipment_no).count()
                        if(st_count>0){
                            throw "该订单"+header.order_base_line_no+"已生成结算单,不能修改件毛体,不能修改加拼关单号["+confirm.sp__shipment_no+"]退回至承运商";
                        }
                    }
                })
            }
            common.checkRepeatGdNo($,order_base_line_no,gd_no,check_map)
            if(common.isNullOrEmpty(gd_nos[0].gd_no) || gd_no!=gd_nos[0].gd_no){
                $.queryService.createUpdate("tm_order_base_line").eq("order_base_line_no",order_base_line_no)
                    .set("gd_no",gd_no)
                    .update()
            }else{
                $.queryService.createUpdate("tm_order_base_line").eq("order_base_line_no",order_base_line_no)
                    .set("gd_no",gd_no)
                    .update()
            }
            //更新对应的运输订单明细和运单明细
            $.queryService.createUpdate("tm_order_release_line").eq("order_base_line_no",order_base_line_no)
                .set("gd_no",gd_no)
                .update()
            $.queryService.createUpdate("tm_shipment_line").eq("order_base_line_no",order_base_line_no)
                .set("gd_no",gd_no)
                .update()
            //添加基础订单号
            ob_no_set_list.add(order_base_line_no.split("-")[0])
            ob_line_list.add(header)
        }

    }
    ob_no_set_list.forEach(function (ob){
        ob_no_list.add(ob)
    })
    // 返回信息
    if (wrong_delivery.length <= 0) {
        response.code = 'none';
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.import_success")
    }
}