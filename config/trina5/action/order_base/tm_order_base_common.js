function logmsg(msg) {
    common.getLogger("**********tm_order_base_common.js**********").info(msg);
}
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

//国际基础订单发放校验公共方法
common.tmObSeaCheckToRelease = function($,tmOrderBase,tmOrderBaseLines){
  //1、基础订单校验
  //1.1、版本号
  if (common.isNullOrEmptyNew(tmOrderBase)) {
    //请勾选基础订单进行操作
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkTmOrderBaseIsNull", args, "默认内容");
  }
  var tmOrderBaseDataBase = $.queryService.select("tm_order_base").eq("id",tmOrderBase.id).find();
  if (common.isNullOrEmptyNew(tmOrderBaseDataBase)) {
    //基础订单[{0}]已被他人更新，请刷新后重试
    var args=[tmOrderBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBVersion", args, "默认内容");
  }
  //1.2、校验是否需要订舱委托且是否订舱委托完成
  if (tmOrderBaseDataBase.booking_status == 'unbooking' || tmOrderBaseDataBase.booking_status == 'booking_commission' || _isNullOrEmpty(tmOrderBaseDataBase.booking_status)) {
    // 未订舱委托，则校验是否需要订舱委托--海运非FOB
    if (tmOrderBaseDataBase.inco_term_gid != 'FOB' && tmOrderBaseDataBase.inco_term_gid != 'FCA') {
      if (_isNullOrEmpty(tmOrderBaseDataBase.transport_mode)) {
        //基础订单[{0}]未填写运输方式
        var args=[tmOrderBase.order_base_no]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoTransportMode", args, "默认内容");
      }else {
        if (tmOrderBaseDataBase.transport_mode == '2' || tmOrderBaseDataBase.transport_mode == '3') {
          throw '基础订单['+ tmOrderBaseDataBase.order_base_xid +']未完成订舱委托'
        }
      }
    }
  }
  //2、基础订单明细校验
}

//基础订单-国际业务-按明细发放
actions.tmObSeaReleaseToOrByLines = function($,namespace, request, response) {
  //一、接收页面传来的数据
  $.jdbcTemplate.update("call vpd.set_user('"+ $.userName  +"')")
  var rows = request.body.selectedRows;
  var linesData = request.body.aux.linesData;
  var selectAll = request.body.aux.selectAll;
  logmsg("=====obSeaReleaseToOrByLines-rows=====" + rows);
  logmsg("=====obSeaReleaseToOrByLines-selectAll=====" + selectAll);
  var check_map = common.hashMap();

  var order_release_no = $.businessNumberService.generateByCode("order_release_no");

  // 二、按明细发放时，判断是否勾选明细数据行，否则全部发放，是则按勾选的明细数据发放
  if (linesData.size() <= 0 || selectAll) {
    //三、未勾选明细数据，或全选了明细数据，则基础订单全部发放
    for (var i = 0; i < rows.length; i++) {
      //3.1、循环基础订单，分别全量发放
    }
  }else {
    //四、勾选了部分明细数据，则将对应的明细全部发放
  }
}
