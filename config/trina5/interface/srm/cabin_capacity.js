/**
* 舱保量--SRM将舱保量推送到TMS系统;
* 描述: 1、SRM->IPAAS->TMS;
* @param $
* @auth hss 20241114
*/
httpHandlers.srm_cabin_capacity= {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========srm_cabin_capacity");
        var jsonText;//接收参数
        //返回报文map
        var respData = common.hashMap()
        try {
         $.doInNewTransaction(function (status) {
            //获取上游IPAAS传输过来的信息
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
             if(jsonText === '{}'){
               throw "报文信息为空";
               }
            //增加报文原始信息存储
            if (common.isNullOrEmptyNew(jsonText)) {
               throw "报文信息为空";
            }
         //logger.info("jsonText============:"+jsonText)
         var rows = JSON.parse(jsonText);        
         rows.forEach(function(row){
            //判断数据是否为空
            if (common.isNullOrEmptyNew(row.srmId)) {
               throw "SRM唯一标识不能为空";
            } else if(common.isNullOrEmptyNew(row.shippingCompany)){
               throw "船公司不能为空";
            }else if(common.isNullOrEmptyNew(row.approx)){
                throw "约号不能为空";
             }else if(common.isNullOrEmptyNew(row.route)){
                throw "航线不能为空";
             }else if(common.isNullOrEmptyNew(row.pol)){
                throw "POL不能为空";
             }else if(common.isNullOrEmptyNew(row.pod)){
                throw "POD不能为空";
             }else if(common.isNullOrEmptyNew(row.holdCapacity)){
                throw "舱保量不能为空";
             }else if(common.isNullOrEmptyNew(row.startTime)){
                throw "开始时间不能为空"
             }else if(common.isNullOrEmptyNew(row.endTime)){
                throw "结束时间不能为空";
             }
             //交通港效验
             var portPol = $.queryService.select("md_port_query").eq("name", row.pol).count();
             if(portPol==0){
               throw "POL["+row.pol+"]基础数据不存在";
             }
             var portPod = $.queryService.select("md_port_query").eq("name", row.pod).count();
             if(portPod==0){
               throw "POD["+row.pod+"]基础数据不存在";
             }
          //===========更新标识信息，业务判断============
          var startTime = row.startTime;
          var endTime = row.endTime;
          if(row.startTime.length<=10){
            startTime = row.startTime+" 00:00:00";
          }
           if(row.endTime.length<=10){
            endTime = row.endTime+" 00:00:00";
          }
          var gkMap = common.hashMap();
              gkMap.put("srm_id",row.srmId); //SRM唯一标识
              gkMap.put("shipping_company",row.shippingCompany); //船公司
              gkMap.put("approx",row.approx); //约号
              gkMap.put("route",row.route); //航线
              gkMap.put("pol",row.pol); //POL
              gkMap.put("pod",row.pod); //POD
              gkMap.put("hold_capacity",row.holdCapacity); //舱保量
              gkMap.put("start_time",common.parseDateTime(startTime,'yyyy-MM-dd HH:mm:ss')); //开始时间
              gkMap.put("end_time",common.parseDateTime(endTime,'yyyy-MM-dd HH:mm:ss'));//结束时间
              gkMap.put("free_box_at_the_starting_port",common.isNullOrEmptyNew(row.freeBoxAtTheStartingPort)==true?"":row.freeBoxAtTheStartingPort); //起始港免用箱
              gkMap.put("free_box_at_destination_port",common.isNullOrEmptyNew(row.freeBoxAtDestinationPort)==true?"":row.freeBoxAtDestinationPort); //目的港免用箱
              gkMap.put("remark", common.isNullOrEmptyNew(row.remark)==true?"":row.remark); //备注
              gkMap.put("data_source","SRM");//数据来源
         
              //根据同步标识，进行更新或者新增
              var dataM = $.queryService.select("tm_cabin_allowance").eq("srm_id", row.srmId).findAll("id");
              if(dataM.size()==0){//==新增==
                $.queryService.insert("tm_cabin_allowance",gkMap);
              }else{//==更新==
                $.queryService.createUpdate("tm_cabin_allowance").set(gkMap).eq("srm_id", row.srmId).update(); 
              }

          });  
         }); 
          //定义返回数据参数
          respData.put("code",'200');
          respData.put("data",'');
          respData.put("msg",'调用成功');
         //返回报文
         httpResponse.addHeader('Content-Type', 'application/json');
         httpResponse.writer.println(common.toJson(respData));
            
      } catch (e) {
            logger.info("错误信息~~~~~~~~~~~~~~~~~~~~~" + e);
            //构造返回数据
             respData.put("code","400");
             respData.put("data",'');
             respData.put("msg",'调用失败:'+e);
            httpResponse.addHeader('Content-Type', 'application/json');  
            httpResponse.writer.println(common.toJson(respData));
        }
     //调用过公共日志接口方法
     common.insertInterfaceLogCommon ($,"tm_interface_log","srm_cabin_capacity","SRM舱保量接口下放",jsonText,respData,"SRM")
    }
}
httpHandlers.srm_cabin_capacity.user = "DEFAULT.ADMIN"
httpHandlers.srm_cabin_capacity.transaction = true


