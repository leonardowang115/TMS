//初始时获取运单信息
mobileActions.getShipmentOrders = function ($, request,  response) {
    logger.info("=========getShipmentOrders========");
    var row = request.getBody();//获取参数信息
    var args = row.args;
    var pageNums = (args.pageNum-1);//分页
    //获取查询条件
    var searchL = row.args.restrictions;
    logger.info("=========args========"+args);    
    logger.info("=========手机号========"+$.extId+"==="+$.userName);

    var selectSql = $.queryService.select('tm_shipment').in('confirm_status', "NEW,CONFIRM_FAIL,CANCEL");

   //调用公共方法返回sql
    var returnSql= common.appSearch($, searchL, selectSql, "tm_shipment");
    //==判断是否是司机登录===
    if(!common.isNullOrEmpty($.extId) && !common.isNullOrEmpty($.userName)){
        if($.userName=="DEFAULT.CARRIER_ADMIN"){
           returnSql = returnSql.eq("driver_tel",$.extId);
        }
    }
    var shipmentList;
    if(!common.isNullOrEmpty(searchL)){
        shipmentList =returnSql.findAll();
     }else{
        shipmentList =returnSql.find(pageNums, args.pageSize);
     }
   //返回参数
   var map = common.hashMap();
       map.put("datas", shipmentList);
    response.data = map;
    response.message = 'success'
  }

  //初始时获取运单所有节点状态
mobileActions.getShipmentEvent = function ($, request,  response) {
   logger.info("=========getBookingOrderBlEvent========");
   var row = request.getBody();//获取参数信息  
   var shipmentNo = row.args.shipmentNo;
   var eventList = $.queryService.select('tm_shipment_event').eq('shipment_no', shipmentNo).findAll();;

    logger.info("=========eventList========"+eventList.size());                                              
  //返回参数
  var map = common.hashMap();
      map.put("datas",eventList);
   response.data = map;
   response.message = 'success'
}


//运单--进度更新--派车、已到厂、仓库已发货、进港(到目的地)
mobileActions.getMassShipmentTruckList = function($, request, response) {
   var body = request.getBody();//获取参数信息  
   var rows =body.aux.rows;//运单数据
   var aux =body.aux.aux;//车辆数据
   var list = common.arrayList();
    list.add(rows);
    //时间转换
    if(!common.isNullOrEmpty(aux.local_etd)){
      aux.local_etd =  common.parseDateTime(aux.local_etd, 'yyyy-MM-dd HH:mm:ss');
    }
    //已提空箱
    if(!common.isNullOrEmpty(aux.empty_container_finish_time)){
      aux.empty_container_finish_time =  common.parseDateTime(aux.empty_container_finish_time, 'yyyy-MM-dd HH:mm:ss');
    }
    //已到厂时间
    if(!common.isNullOrEmpty(aux.actual_arrival_factory_time)){
      aux.actual_arrival_factory_time =  common.parseDateTime(aux.actual_arrival_factory_time, 'yyyy-MM-dd HH:mm:ss');
    }
    //仓库到货时间
    if(!common.isNullOrEmpty(aux.local_atd)){
      aux.local_atd =  common.parseDateTime(aux.local_atd, 'yyyy-MM-dd HH:mm:ss');
    }
    //进港时间
    if(!common.isNullOrEmpty(aux.local_ata)){
      aux.local_ata =  common.parseDateTime(aux.local_ata, 'yyyy-MM-dd HH:mm:ss');
    }
    //装船完成时间
    if(!common.isNullOrEmpty(aux.actual_shipment_time)){
        aux.actual_shipment_time =  common.parseDateTime(aux.actual_shipment_time, 'yyyy-MM-dd HH:mm:ss');
    }
    //开船时间
    if(!common.isNullOrEmpty(aux.m_atd)){
        aux.m_atd =  common.parseDateTime(aux.m_atd, 'yyyy-MM-dd HH:mm:ss');
    }
    //实际到港时间
    if(!common.isNullOrEmpty(aux.m_ata)){
        aux.m_ata =  common.parseDateTime(aux.m_ata, 'yyyy-MM-dd HH:mm:ss');
    }
    //实际清关时间
    if(!common.isNullOrEmpty(aux.actual_clearance_time)){
        aux.actual_clearance_time =  common.parseDateTime(aux.actual_clearance_time, 'yyyy-MM-dd HH:mm:ss');
    }
    //提重箱时间
    if(!common.isNullOrEmpty(aux.destination_pickup_time)){
        aux.destination_pickup_time =  common.parseDateTime(aux.destination_pickup_time, 'yyyy-MM-dd HH:mm:ss');
    }
    //实际还空箱时间
    if(!common.isNullOrEmpty(aux.back_empty_box_time)){
        aux.back_empty_box_time =  common.parseDateTime(aux.back_empty_box_time, 'yyyy-MM-dd HH:mm:ss');
    }
    //上报时间
    if(!common.isNullOrEmpty(aux.report_time)){
        aux.report_time =  common.parseDateTime(aux.report_time, 'yyyy-MM-dd HH:mm:ss');
    }
   //调用运单更新公共方法
    logger.info("rows为"+common.toJson(rows))
    logger.info("aux为"+common.toJson(aux))
   common.tm_sp_update_progress($,rows,aux,"manual")
   if(aux.ship_event_code == 'truck_vehicle_dispatching'){
       //派车节点填写的信息
       //更新托盘数、数量、总功率
       var maps = common.hashMap();
       if(!common.isNullOrEmpty(aux.qty)){
           maps.put("qty",aux.qty);
           rows[0].put("qty",aux.qty);
       }
       if(!common.isNullOrEmpty(aux.power)){
           maps.put("power",aux.power);
           rows[0].put("power",aux.power);
       }
       if(!common.isNullOrEmpty(aux.warehouse_remark)){
           maps.put("warehouse_remark",aux.warehouse_remark);
           rows[0].put("warehouse_remark",aux.warehouse_remark);
       }
       if(!common.isNullOrEmpty(aux.pallets)){
           maps.put("pallets",aux.pallets);
           rows[0].put("pallets",aux.pallets);
       }

       if (maps.size()>0){
           if(rows[0].order_type.indexOf("国内")>=0 && rows[0].execute_bu=="CMBU"){
               var ors= $.queryService.select("tm_order_release").eq("id",rows[0].order_release_id).findAll("or_generate_source")
               if(ors.size()>0){
                   if(ors[0].or_generate_source=='scp'){
                       //来源是scp发货通知的
                       if(rows[0].equipment && rows[0].indexOf('按托')>=0){
                           logmsg("===更新前的运单为"+common.toJson(rows[0]))
                           //公路按托的才可以更新总功率等
                           $.queryService.update('tm_shipment', rows[0]);
                       }
                   }else{
                       logmsg("===更新前的运单为"+common.toJson(rows[0]))
                       $.queryService.update('tm_shipment', rows[0]);
                   }
               }
           }
       }
   }
   //返回参数
  var map = common.hashMap();
  map.put("messageType","success");
  response.data = map;
  response.message = 'success';
}



//获取地图KEY相关数据
mobileActions.getMap = function($, request, response) {
   var body = request.getBody();//获取参数信息  
    var wechatKey = $.queryService.select("preference").eq("key", "app.wechatKey").find().value;
    var jsKey = $.queryService.select("preference").eq("key", "app.jsKey").find().value;
    var securityJsCode = $.queryService.select("preference").eq("key", "app.securityJsCode").find().value;
    var serviceProvider = $.queryService.select("preference").eq("key", "app.serviceProvider").find().value;
   var map =common.hashMap();
      map.put("wechatKey",wechatKey);
      map.put("jsKey",jsKey);
      map.put("securityJsCode",securityJsCode);
      map.put("serviceProvider",serviceProvider);
  logger.info("map=================="+common.toJson(map))
   //返回参数
  response.data = map;
  response.message = 'success';
}


//运单--在途上报
mobileActions.getOnWayReport = function($, request, response) {
   var body = request.getBody();//获取参数信息  
   var row =body.args.row;//运单数据
   var aux =body.aux;//上报数据
   // logger.info("row============="+common.toJson(row))
    logger.info("aux============="+common.toJson(aux))
   //调用运单更新公共方法
   var eventMap = common.hashMap();
     eventMap.put("report_explain",aux.report_explain);//事件内容
     eventMap.put("report_location",aux.address);//上报地点
     eventMap.put("report_time",common.now());//上报时间--当前时间
     eventMap.put("report_remark",aux.report_remark);//备注
     eventMap.put("longitude",aux.longitude);//经度
     eventMap.put("latitude",aux.latitude);//纬度
      //组装文件
      var fileStr="";
      if(!common.isNullOrEmpty(aux.images)){
         var parmList = aux.images.split('|');
         parmList.forEach(function(img) {
            var documentData = $.queryService.select("document").eq("code", img).find();
            if(documentData!=null){
               var auxFiles =documentData.filename +"="+ img;
               fileStr+=auxFiles+"|";
            }
         })
         fileStr = fileStr.replace(/\|$/, "");
      } 
     eventMap.put("image",fileStr);//图片
     //补充公共节点信息
      eventMap.put("order_base_id",row.order_base_id);
      eventMap.put("current_code",aux.ship_event_code);
      eventMap.put("event_time",common.now());
      eventMap.put("data_source","APP");
      eventMap.put("business_type",row.business_type);
      //如果是司机获取手机号，如果是用户直接获取
      if($.userName =='DEFAULT.CARRIER_ADMIN'){
         eventMap.put("identify",$.userName);
      }else{
         eventMap.put("identify",$.extId);
      }
      eventMap.put("shipment_id",row.id);
      eventMap.put("shipment_no",row.shipment_no);  
   $.queryService.insert("tm_shipment_event",eventMap);
   
   //返回参数
  var map = common.hashMap();
  map.put("messageType","success");
  response.data = map;
  response.message = 'success';
}