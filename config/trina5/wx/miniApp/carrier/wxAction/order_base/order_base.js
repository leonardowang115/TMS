//初始时获取基础订单信息--订舱委托
mobileActions.getBookingOrder = function ($, request,  response) {
    logger.info("=========getBookingOrder========");
    var row = request.getBody();//获取参数信息
    var args = row.args;
    var pageNums = (args.pageNum-1);//分页
    //获取查询条件
    var searchL = row.args.restrictions;
    var selectSql = $.queryService.select('tm_order_base').ne('booking_status', "unbooking").isNotNull("carrier")
                                                    .eq("booking_status","booking_commission");

     logger.info("=========args========"+args);                                              
   //调用公共方法返回sql
   var returnSql= common.appSearch($, searchL, selectSql,"tm_order_base");
   var bookList
   if(!common.isNullOrEmpty(searchL)){
      bookList =returnSql.findAll();
   }else{
     bookList =returnSql.find(pageNums, args.pageSize);
   }
   
   //返回参数
   var map = common.hashMap();
       map.put("datas",bookList);
    response.data = map;
    response.message = 'success'
  }

//初始时获取基础订单明细数据
mobileActions.getBookingOrderLine = function ($, request,  response) {
    logger.info("=========getBookingOrderLine========");
    var row = request.getBody();//获取参数信息  
    var orderBaseId = row.args.orderId;
    var lineList = $.queryService.select('tm_order_base_line_query').eq('order_base_id', orderBaseId).findAll();;

     logger.info("=========lineList========"+lineList.size());                                              

   //返回参数
   var map = common.hashMap();
       map.put("datas",lineList);
    response.data = map;
    response.message = 'success'
}


//初始时获取基础订单所有节点
mobileActions.getBookingOrderBlEvent = function ($, request,  response) {
    logger.info("=========getBookingOrderBlEvent========");
    var row = request.getBody();//获取参数信息  
    var orderBaseId = row.args.orderId;
    var eventList = $.queryService.select('tm_bl_event').eq('order_base_id', orderBaseId).findAll();;

     logger.info("=========eventList========"+eventList.size());                                              
   //返回参数
   var map = common.hashMap();
       map.put("datas",eventList);
    response.data = map;
    response.message = 'success'
}


//基础订单--订舱确认（进度更新）
mobileActions.updateTmBlEvent = function ($, request,  response) {
  var body = request.getBody();//获取参数信息  
  var rows =body.aux.rows;//订单数据
  var aux =body.aux.aux;//订舱数据
  var list = common.arrayList();
   list.add(rows);
    
    //订舱确认时间
    if(!common.isNullOrEmpty(aux.event_date)){
      aux.event_date =  common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss');
    
    }
    logger.info("aux.event_date=========="+aux.event_date)
   //预计装箱时间
    if(!common.isNullOrEmpty(aux.estimated_pack_time)){
      aux.estimated_pack_time =  common.parseDateTime(aux.estimated_pack_time, 'yyyy-MM-dd HH:mm:ss');
    }
     //预计开船时间
    if(!common.isNullOrEmpty(aux.etd)){
      aux.etd =  common.parseDateTime(aux.etd, 'yyyy-MM-dd HH:mm:ss');
    }
     //预计到港时间
    if(!common.isNullOrEmpty(aux.eta)){
      aux.eta =  common.parseDateTime(aux.eta, 'yyyy-MM-dd HH:mm:ss');
    }
     //预计开港日期
    if(!common.isNullOrEmpty(aux.epo)){
      aux.epo =  common.parseDateTime(aux.epo, 'yyyy-MM-dd HH:mm:ss');
    }
      //预计截港日期
    if(!common.isNullOrEmpty(aux.epc)){
      aux.epc =  common.parseDateTime(aux.epc, 'yyyy-MM-dd HH:mm:ss');
    }
      //驳船ETD
    if(!common.isNullOrEmpty(aux.f_etd)){
      aux.f_etd =  common.parseDateTime(aux.f_etd, 'yyyy-MM-dd HH:mm:ss');
    }
    //驳船ETA
    if(!common.isNullOrEmpty(aux.f_eta)){
      aux.f_eta =  common.parseDateTime(aux.f_eta, 'yyyy-MM-dd HH:mm:ss');
    }
    if(!common.isNullOrEmpty(aux.m_vsl_voy) && aux.m_vsl_voy.indexOf("/")<=0){
        //船名船次不包含/
        throw '填写的船名船次'+aux.m_vsl_voy+"不符合规则,必须包含/"
    }
  //基础订单、节点数据更新
  var message=common.tm_ob_update_progress($, list, aux, "manual");
   //返回参数
   if(common.isNullOrEmpty(message)){
      message = "success";
   }
  var map = common.hashMap();
  map.put("messageType",message);
  response.data = map;
  response.message = 'success';
}


//基础订单--修改船期
mobileActions.changeShippingDateSubmit = function ($, request,  response) {
  var body = request.getBody();//获取参数信息  
  var list =body.aux.rows;
  var changeShippingDatePanel = body.aux.changeShippingDate;//船期数据
  var rows = common.arrayList();//订单数据
      rows.add(list);
       //提货时间
    if(!common.isNullOrEmpty(changeShippingDatePanel.early_pickup_date)){
      changeShippingDatePanel.early_pickup_date =  common.parseDateTime(changeShippingDatePanel.early_pickup_date, 'yyyy-MM-dd HH:mm:ss');
    
    }
    //预计开船时间
    if(!common.isNullOrEmpty(changeShippingDatePanel.etd)){
      changeShippingDatePanel.etd =  common.parseDateTime(changeShippingDatePanel.etd, 'yyyy-MM-dd HH:mm:ss');
    }
     //预计装箱时间
    if(!common.isNullOrEmpty(changeShippingDatePanel.estimated_pack_time)){
      changeShippingDatePanel.estimated_pack_time =  common.parseDateTime(changeShippingDatePanel.estimated_pack_time, 'yyyy-MM-dd HH:mm:ss');
    }
     //预计到港时间
    if(!common.isNullOrEmpty(changeShippingDatePanel.eta)){
      changeShippingDatePanel.eta =  common.parseDateTime(changeShippingDatePanel.eta, 'yyyy-MM-dd HH:mm:ss');
    }
     //预计开港日期
    if(!common.isNullOrEmpty(changeShippingDatePanel.epo)){
      changeShippingDatePanel.epo =  common.parseDateTime(changeShippingDatePanel.epo, 'yyyy-MM-dd HH:mm:ss');
    }
      //预计截港日期
    if(!common.isNullOrEmpty(changeShippingDatePanel.epc)){
      changeShippingDatePanel.epc =  common.parseDateTime(changeShippingDatePanel.epc, 'yyyy-MM-dd HH:mm:ss');
    }
       //实绩开船时间
    if(!common.isNullOrEmpty(changeShippingDatePanel.actual_sail_time)){
      changeShippingDatePanel.actual_sail_time =  common.parseDateTime(changeShippingDatePanel.actual_sail_time, 'yyyy-MM-dd HH:mm:ss');
    }
      //驳船ETD
    if(!common.isNullOrEmpty(changeShippingDatePanel.f_etd)){
      changeShippingDatePanel.f_etd =  common.parseDateTime(changeShippingDatePanel.f_etd, 'yyyy-MM-dd HH:mm:ss');
    }
      //驳船实际开船时间
    if(!common.isNullOrEmpty(changeShippingDatePanel.f_atd)){
      changeShippingDatePanel.f_atd =  common.parseDateTime(changeShippingDatePanel.f_atd, 'yyyy-MM-dd HH:mm:ss');
    }
    //驳船ETA
    if(!common.isNullOrEmpty(changeShippingDatePanel.f_eta)){
      changeShippingDatePanel.f_eta =  common.parseDateTime(changeShippingDatePanel.f_eta, 'yyyy-MM-dd HH:mm:ss');
    }
    if(!common.isNullOrEmpty(changeShippingDatePanel.m_vsl_voy) && changeShippingDatePanel.m_vsl_voy.indexOf("/")<=0){
        //船名船次不包含/
        throw '填写的船名船次'+changeShippingDatePanel.m_vsl_voy+"不符合规则,必须包含/"
    }
      logger.info("rows==="+rows)
  //===========修改船期开始=============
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
    update_map.put("hbl",changeShippingDatePanel.hbl); //HBL
    update_map.put("ams_no",changeShippingDatePanel.ams_no); //AMS
    update_map.put("entry_ship_no",changeShippingDatePanel.entry_ship_no); //进仓编号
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
    logger.info("=======更新基础数据了========");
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
        shipping_date_log_map.put("hbl",changeShippingDatePanel.hbl);
        shipping_date_log_map.put("ams_no",changeShippingDatePanel.ams_no);
        shipping_date_log_map.put("entry_ship_no",changeShippingDatePanel.entry_ship_no);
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
            logger.info("=====推送标识为"+nl.push_cms);
            if((nl.push_cms=="1" || nl.push_cms=="4") && ol.booking_no != nl.booking_no && ol.order_base_no==nl.order_base_no){
                //如果已推送cms并且更新的订舱号,更新推送标识为0
                logger.info("=====更新了订舱号")
                $.queryService.createUpdate("tm_order_base").eq("order_base_no",nl.order_base_no).set("push_cms","0").set("feedback_status",null).update()
            }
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
                    "f_atd","驳船实际开船时间"
                )
                email_change_message=common.schedule_compare_change($,ol,nl,map,shipping_date_log_map)
                $.queryService.createUpdate("tm_order_base").eq("id",nl.id).set("change_message",email_change_message).update()
            }
        })
        if(!common.isNullOrEmpty(email_change_message)){
            shipping_date_log_map.put("change_message",email_change_message);
            shipping_date_log_list.add(shipping_date_log_map)
        }
    })
  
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
    logger.info("====查到的结算单位"+common.toJson(settlement_list))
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
    logger.info("====修改记录表长度"+shipping_date_log_list.length)
    if(shipping_date_log_list.length){
        $.queryService.batchInsert("tm_shipping_date_log",shipping_date_log_list);
    }
    // 触发更新eta超过三天预警
    common.tmOverseaEtaChangeEmailSend($,null,ob_id_list,null);

   //返回参数
  var map = common.hashMap();
  map.put("messageType","success");
  response.data = map;
  response.message = 'success';
}

//基础订单--提货单上传
mobileActions.getLadingUpload = function ($, request,  response) {
    var body = request.getBody();//获取参数信息  
    var list =body.aux.rows;
    var aux = body.aux.ladingUpload;//船期数据
    var rows = common.arrayList();//订单数据
        rows.add(list);

   var row=rows[0];
    var origin_bl_no=row.bl_no

    //组装文件
    var fileStr="";
    if(common.isNullOrEmpty(aux.image_group)){
        var parmList = aux.image_group.split('|');
        parmList.forEach(function(img) {
        var documentData = $.queryService.select("document").eq("code", img).find();
        if(documentData!=null){
            var auxFiles =documentData.filename +"="+ img;
            fileStr+=auxFiles+"|";
        }
        })
        fileStr = fileStr.replace(/\|$/, "");
    }else{
        common.checkFileCorrection($,aux.image_group)
    }
   //时间转换
   var on_board_time = common.parseDateTime(aux.on_board_time, 'yyyy-MM-dd HH:mm:ss');
    row.put("image_group",fileStr)
    row.put("on_board_time",on_board_time)
    row.put("file_upload_time",common.now())
    row.put("file_upload_user",$.userName)
    row.put("loading_upload_status","1")
    row.put("bl_no",common.isNullOrEmpty(aux.bl_no)?row.bl_no:aux.bl_no)
    $.queryService.update("tm_order_base",row,"image_group","on_board_time","file_upload_time","file_upload_user","loading_upload_status","bl_no");
    //提单上传完成之后调用cms提单回传接口
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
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
    if ((!(common.isNullOrEmpty(row.bl_no)||common.isNullOrEmpty(row.booking_no))) && row.order_type.indexOf("国际")>=0){
        list.add(row)
        try {
            //调用提单信息回传接口
            adapterProtocolService.outputs(null, "blInformationReturn", list);
        } catch (e) {
        }
    }
    //国际支架：提单文件上传,查询提单下的对应的所有运单,对其运单的查找出库单,进行发放wms签收数据。如果没有出库单,上传报错。
    logger.info("row.order_type=="+row.order_type+"==execute_bu=="+row.execute_bu)
    if(row.order_type.indexOf("国际")>=0 && row.execute_bu=="TBU"){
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
            logger.info("aux.image_group====="+fileStr)
             var auxMap =common.hashMap();
                auxMap.time=$.now();
                auxMap.sign_status="正常签收";//签收状态
                auxMap.files=fileStr;//文件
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
   //返回参数
   var map = common.hashMap();
   map.put("messageType","success");
   response.data = map;
   response.message = 'success';

}

//判断list是否为空
function scpListIsNullOrEmpty(list) {
  if (list == null || list.size() <= 0) {
      return true;
  }else {
      return false;
  }
}

  /* 传输的查询list: searchList; sql语句; 注意sql必须是不带find、findAll的, 便于拼接
   * table表名称
   *公共查询方法
   */
  common.appSearch =function ($, searchList, sql, table){
    if(!common.isNullOrEmpty(searchList)){
        searchList.forEach(function(aux){
            if(aux.type=='like'){
                sql = sql.and(""+table+"."+aux.field+" "+aux.type+" '%" +aux.value+'%'+"'")
            }
        })
    }
    return sql;
  }
