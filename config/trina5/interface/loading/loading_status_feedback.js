/**
* WMS作业状态回传TMS接口
* 描述: 1、WMS->IPAAS->TMS; IPAAS下放作业状态回传数据
* @param $
* @auth hss 20241226
*/
httpHandlers.loading_status_feedback= {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========loading_status_feedback");
        var jsonText;//接收参数
        //返回报文map
        var respData = common.hashMap()
        try {
            var map = common.hashMap();
            //获取上游IPAAS传输过来的作业状态信息
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
           //logger.info("==============jsonText================" + jsonText)
            //增加报文原始信息存储
            if (common.isNullOrEmptyNew(jsonText)) {
               throw "报文信息为空";
            }
            var rows = JSON.parse(jsonText);         
            rows.forEach(function(row){
                 //=========获取json中的参数============
                if (common.isNullOrEmptyNew(row.shipmentNo)) { throw "运单号不能为空";} 
                if(common.isNullOrEmptyNew(row.statusNum)){ throw "状态编号不能为空";}

                 //====查询运单号：
                var shipmentData = $.queryService.select("tm_shipment").eq("shipment_no",row.shipmentNo).find("id","wms_status");
                if(shipmentData==null){
                    throw "该运单信息暂无数据";
                }else{
                    if(shipmentData.get(0).wms_status!=null && shipmentData.get(0).wms_status!=""){
                        throw "运单作业状态已经回传，无法再次回传";
                    }
                }
                var map = common.hashMap();
                    map.put("wms_status",row.statusNum);//状态编号(0表示可修改;1表示不可修改;)
                    map.put("wms_reason",row.reason);//原因说明
             $.queryService.createUpdate("tm_shipment").set(map).eq("shipment_no", row.shipmentNo).update(); 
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
            httpResponse.writer.println(common.toJson(respData));
        }
     //调用过公共日志接口方法
     common.insertInterfaceLogCommon ($,"tm_interface_log","loading_status_feedback"," WMS作业状态反馈TMS接口",jsonText,respData,"WMS")
    }
}
httpHandlers.loading_status_feedback.user = "DEFAULT.ADMIN"
httpHandlers.loading_status_feedback.transaction = true

