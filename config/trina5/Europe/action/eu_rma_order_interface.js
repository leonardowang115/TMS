/**
* 欧洲-RMA订单反馈(状态)接口
* 描述: 1、货代(海航)主动推送TMS订单状态
* @param $
* @auth hss 20241210
*/
httpHandlers.hih_to_tms_order_status= {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========hih_to_tms_order_status");
        var jsonText;//接收参数
        //返回报文map
        var respData = common.hashMap()
        try {
         $.doInNewTransaction(function (status) {
            //获取上游海航传输过来的RMA订单状态
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
           //logger.info("==============jsonText================" + jsonText)
            //增加报文原始信息存储
            if (common.isNullOrEmptyNew(jsonText)) {
                throw "报文信息为空";
            }
            var row = JSON.parse(jsonText);
            //为空判断
            if(common.isNullOrEmptyNew(row.deliveryId)){
               throw "SNID不能为空";
            }else if(common.isNullOrEmptyNew(row.status)){
               throw "状态信息不能为空";
            }else if(common.isNullOrEmptyNew(row.whseid)){
               throw "仓库ID不能为空";
            }
            //=========获取json中的参数============
            var deliveryId = row.deliveryId;//SNID
            var msg = row.msg;//反馈信息描述
            var status = row.status;//状态
            var whseId = row.whseid;//仓库ID
         //===========更新标识信息，业务判断============
         logger.info("==============status================" + row.status)
         var hihMap = common.hashMap();
             hihMap.put("msg",msg); //反馈信息描述
             hihMap.put("whseid",whseId); //仓库ID
             hihMap.put("status",status); //状态
            //====查询订单状态数据是否存在,不等于删除的===
            var dataList = $.queryService.select("eu_rma_order").eq("release_order",deliveryId).ne("is_cancel","1").find();
             if(dataList ==null){
                var args= [deliveryId];
                throw "SNID["+deliveryId+"]不存在,请先下发订单";
             }else{
                if(status=="Invalid"){
                  hihMap.put("is_cancel","1"); //取消状态，删除
                }
                if(dataList.status!="Completed"){
                  $.queryService.createUpdate("eu_rma_order").set(hihMap).eq("release_order", deliveryId).ne("is_cancel","1").update();
                }else{
                  throw "该订单已经完成,无法修改状态";
                }
             }
           })
          //定义返回数据参数
          respData.put("code",'200');
          respData.put("data",'success');
          respData.put("msg",'调用成功');
         //返回报文
         httpResponse.addHeader('Content-Type', 'application/json');
         httpResponse.writer.println(common.toJson(respData));

      } catch (e) {
            logger.info("错误信息~~~~~~~~~~~~~~~~~~~~~" + e);
            //构造返回数据
             respData.put("code","400");
             respData.put("data",'faile');
             respData.put("msg",'调用失败:'+e);
            httpResponse.addHeader('Content-Type', 'application/json'); 
            httpResponse.writer.println(common.toJson(respData));
        }
     //调用过公共日志接口方法
     common.insertInterfaceLogCommon ($,"tm_interface_log","hih_to_tms_order_status","欧洲-海航反馈RMA订单状态接口",jsonText,respData,"HIH")
    }
}
httpHandlers.hih_to_tms_order_status.user = "DEFAULT.EDI"
httpHandlers.hih_to_tms_order_status.transaction = true


/**
* 欧洲-RMA订单反馈(状态)(转发给WMS);
* 描述: 1、TMS转发RMA订单状态给WMS;TMS->WMS
* @param $ orderStatusList 订单状态数组;
* @auth hss 20241210
*/
common.rma_order_status_forward_wms = function ($, orderList) {
   logger.info("===rma_order_status_forward_wms===");
     //循环获取数据
     orderList.forEach(function(aux){
        var statusMap = common.hashMap();
            statusMap.put("deliveryId",aux.release_order); //SNID
            statusMap.put("msg",aux.msg); //反馈信息描述
            statusMap.put("status",aux.status); //状态
            statusMap.put("whseid",aux.whseid); //仓库ID
            logger.info("==="+common.toJson(statusMap))
         //返回json
         var result = $.getSpringBean("AdapterProtocolService").output("", "order_status_forward_hih",statusMap);
         //var result='{"code":0,"msg":null,"data":{"code":0,"msg":"success"}}';
         logger.info("result==="+result);
         result= JSON.parse(result);
         if(result.code==0){
            result.code=200
            $.queryService.createUpdate("eu_rma_order").set("is_status","1").eq("id", aux.id).update();
         }
      //调用过公共日志接口方法
     common.insertInterfaceLogCommon ($,"tm_interface_log","rma_order_status_forward_wms","欧洲-RMA订单反馈转发WMS接口",common.toJson(statusMap),result,"WMS")
     });
}



/**
* 欧洲-RMA订单接口
* 描述: 1、WMS将RMA订单信息推送至TMS
* @param $
* @auth hss 20241210
*/
httpHandlers.wms_to_tms_rma_order= {
   post: function ($, httpRequest, httpResponse) {
       var logger = common.getLogger("===========wms_to_tms_rma_order");
       var jsonText;//接收参数
       //返回报文map
       var respData = common.hashMap()
       try {
         $.doInNewTransaction(function (status) {
           //获取上游WMS传输过来的RMA订单信息
            jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
           //增加报文原始信息存储
           if (common.isNullOrEmptyNew(jsonText)) {
               throw "报文信息为空";
           }
           var row = JSON.parse(jsonText);
           //为空判断
           if(common.isNullOrEmptyNew(row.ReleaseOrder)){
               throw "SNID不能为空";
            }else if(common.isNullOrEmptyNew(row.RMANo)){
               throw "RMA指令编号不能为空";
            }
         //=========获取json中的参数============
           var headMap = common.hashMap();
               headMap.put("release_order",row.ReleaseOrder); //SNID
               headMap.put("rma_no",row.RMANo); //RMA指令编号
               headMap.put("date",row.Date==null?"":common.parseDateTime(row.Date, "yyyy-MM-dd HH:mm:ss")); //指令日期
               headMap.put("company",row.Company); //收货人全称
               headMap.put("notes",row.Notes); //备注
               headMap.put("vat_number",row.VATNumber); //税号
               headMap.put("address",row.Address); //收货人地址
               headMap.put("contact_person",row.ContactPerson); //联系人
               headMap.put("tele_phone1",row.Telephone1); //联系电话1
               headMap.put("tele_phone2",row.Telephone2); //联系电话2
               headMap.put("tele_phone3",row.Telephone3); //联系电话3
               headMap.put("cs_code",row.CsCode); //仓库项目分类
               headMap.put("country",row.Country); //国家
               headMap.put("email",row.Email); //电子邮箱
               headMap.put("data_source","WMS");//数据来源
               headMap.put("status","NEW");//状态
               headMap.put("is_cancel","0");//是否删除：默认否
               headMap.put("is_push","0");//是否推送：默认否
               headMap.put("is_status","0");//是否推送wms状态:默认否
            //====查询订单数据是否存在===
            var data = $.queryService.select("eu_rma_order").eq("release_order",row.ReleaseOrder).ne("is_cancel","1").count();
            if(data==0){
               $.queryService.insert("eu_rma_order",headMap);
            }else{
               throw "SNID["+row.ReleaseOrder+"]已经存在，请勿重复传输";
             }
            //===明细===
            var ItemList = row.ItemList;//明细数据
            ItemList.forEach(function(aux){
               var detailMap = common.hashMap();
                   detailMap.put("work_order_id",aux.WorkOrderID); //工单号
                   detailMap.put("reservation_no",aux.ReservationNo); //RMA号
                   detailMap.put("product_type",aux.ProductType); //产品型号
                   detailMap.put("power",aux.Power); //单片瓦数
                   detailMap.put("qty",aux.Qty); //片数
                   detailMap.put("batch",aux.Batch); //batch号
                   detailMap.put("stock_type",aux.StockType); //仓库类型
                   detailMap.put("lock",aux.Lock); //货主
                   detailMap.put("whse_id",aux.Whseid); //仓库编码
                   detailMap.put("total_kwp",aux.TotalKWp); //总瓦数
                   detailMap.put("amount",aux.Amount); //总金额
                   detailMap.put("currency",aux.Currency); //币种
                   detailMap.put("rma_order_id",headMap.id); //主从表关联

                  //====查询订单数据是否存在===
                 //var data = $.queryService.select("eu_rma_order_line").eq("batch",aux.Batch).eq("rma_order_id",headMap.id).count();
                  $.queryService.insert("eu_rma_order_line",detailMap);
            });
         });
         //定义返回数据参数
         respData.put("code",'200');
         respData.put("data",'success');
         respData.put("msg",'调用成功');
        //返回报文
        httpResponse.addHeader('Content-Type', 'application/json');
        httpResponse.writer.println(common.toJson(respData));

     } catch (e) {
           logger.info("错误信息~~~~~~~~~~~~~~~~~~~~~" + e);
           //构造返回数据
            respData.put("code","400");
            respData.put("data",'faile');
            respData.put("msg",'调用失败:'+e);
           httpResponse.addHeader('Content-Type', 'application/json');  
           httpResponse.writer.println(common.toJson(respData));
       }
    //调用过公共日志接口方法
    common.insertInterfaceLogCommon ($,"tm_interface_log","wms_to_tms_rma_order","欧洲-WMS下发RMA订单接口",jsonText,respData,"WMS")
   }
}
httpHandlers.wms_to_tms_rma_order.user = "DEFAULT.EDI"
httpHandlers.wms_to_tms_rma_order.transaction = true



/**
* 欧洲-RMA订单接口(转发给海航)-公共方法
* 描述: 1、TMS转发RMA订单信息给海航;TMS->HIH
* @param $
* @auth hss 20241210
*/
common.rma_order_forward_hih = function ($, orderList) {

     //循环获取数据
      for(var i=0; i<orderList.size();i++){
         var row = orderList.get(i);
        var shipmentMap = common.hashMap();
        var goodList = common.arrayList();
            shipmentMap.put("ReleaseOrder",row.release_order); //SNID
            shipmentMap.put("RMANo",row.rma_no); //RMA指令编号
            shipmentMap.put("Date",row.date==null?"":common.formatDateTime(row.date, "yyyy-MM-dd HH:mm:ss")); //指令日期
            shipmentMap.put("Company",row.company); //收货人全称
            shipmentMap.put("Notes",row.notes); //备注
            shipmentMap.put("VATNumber",row.vat_number); //税号
            shipmentMap.put("Address",row.address); //收货人地址
            shipmentMap.put("ContactPerson",row.contact_person); //联系人
            shipmentMap.put("Telephone1",row.tele_phone1); //联系电话1
            shipmentMap.put("Telephone2",row.tele_phone2); //联系电话2
            shipmentMap.put("Telephone3",row.tele_phone3); //联系电话3
            shipmentMap.put("CsCode",row.cs_code); //仓库项目分类->HIH_EU:欧洲业务;HIH_US:美国业务
            shipmentMap.put("Country",row.country); //国家
            shipmentMap.put("Email",row.email); //电子邮箱

            //====明细========
            //根据运单信息查询运单明细
            var lineDate = $.queryService.select("eu_rma_order_line").eq("rma_order_id", row.id).findAll();
            lineDate.forEach(function(aux){
              var lineMap = common.hashMap();
                  lineMap.put("WorkOrderID",aux.work_order_id); //工单号
                  lineMap.put("ReservationNo",aux.reservation_no); //RMA号
                  lineMap.put("ProductType",aux.product_type); //产品型号
                  lineMap.put("Power",aux.power); //单片瓦数
                  lineMap.put("Qty",aux.qty); //片数
                  lineMap.put("Batch",aux.batch); //batch号
                  lineMap.put("StockType",aux.stock_type); //仓库类型
                  lineMap.put("Lock",aux.lock); //货主
                  lineMap.put("Whseid",aux.whse_id); //仓库编码
                  lineMap.put("TotalKWp",aux.total_kwp); //总瓦数
                  lineMap.put("Amount",aux.amount); //总金额
                  lineMap.put("Currency",aux.currency); //币种
                 goodList.add(lineMap);
            });
            shipmentMap.put("ItemList",goodList);//参考-明细
            logger.info("==="+common.toJson(shipmentMap))
         //返回json
         var result = $.getSpringBean("AdapterProtocolService").output("", "rma_order_wms_interface",shipmentMap);
         logger.info("result==="+result);
         result= JSON.parse(result);
         if(result.status==200){
            result.code=200
            $.queryService.createUpdate("eu_rma_order").set("is_push","1").eq("id", row.id).update();
         }
         if(result.errcode==403){
            //重新获取token,调用接口
           var resultToken = $.applicationContext.getBean("AdapterProtocolService").output(null, "hih_rma_token", common.hashMap());
           resultToken = JSON.parse(resultToken);
           $.queryService.createUpdate("adapter_token").set("token",resultToken.SignToken).eq("title", "RMA海航Token").update();
         }
      //调用过公共日志接口方法
     common.insertInterfaceLogCommon ($,"tm_interface_log","rma_order_wms_interface","欧洲-RMA订单转发海航接口",common.toJson(shipmentMap),result,"HIH")
     };

}



/**
* 海航token
* 描述: 1、获取海航的token, 在推送RMA订单给海航时需要的token
* @param $
* @auth hss 20241210
*/
common.hih_rma_token = function ($) {
   // 查询是否已经有token
   var tokenRow = $.queryService.select("adapter_token").eq("title", "RMA海航Token").and("update_date+1/3 >=trunc(sysdate)").find(); // 查询token数据
   if (tokenRow) {
       return tokenRow.token;
   }else {
      //调用接口
       var result = $.applicationContext.getBean("AdapterProtocolService").output(null, "hih_rma_token", common.hashMap());
       logger.info("hih_rma_token======"+result)
       result = JSON.parse(result);
       var token = result.SignToken;
       var tokenUpdate = $.queryService.select("adapter_token").eq("title", "RMA海航Token").find(); // 查询token数据
       if (tokenUpdate !=null) {
           $.queryService.delete('adapter_token').eq("id", tokenUpdate.id).execute();// 更新token数据
       }
       var tokenMap = common.hashMap();
           tokenMap.title = "RMA海航Token";
           tokenMap.token = token;
         $.queryService.insert("adapter_token", tokenMap); // 插入数据

       return token;
   }
}

//定时获取海航token
tasks.hih_rma_token_task = function ($, taskContext, args) {
   logger.info("=========定时获取海航数据=============");
    common.hih_rma_token($);
 }
 tasks.hih_rma_token_task.transaction = true;//加入事务控制

/**
* 定时返回状态WMS
* @param $
* @auth hss 20241024
*/
tasks.hih_rma_status_task = function ($, taskContext, args) {
   logger.info("=========定时返回状态WMS=============");
   var oreDate = $.queryService.select("eu_rma_order").eq("is_status", "0").ne("status", "NEW").findAll(); // 查询数状态未推送、未删除
   common.rma_order_status_forward_wms ($, oreDate);
 }
 tasks.hih_rma_status_task.transaction = true;//加入事务控制


/**
* 发送RMA--》重新发送RMA海航
* @param $
* @auth hss 20241024
*/
actions.send_rma_hih = function($, namespace, request, response) {
   logger.info("===================开始执行》RMA海航========================")
   var queryService = $.getQueryService()
   var actionData = request.body;
   var rows = actionData.selectedRows;
   common.rma_order_forward_hih ($, rows);
}
