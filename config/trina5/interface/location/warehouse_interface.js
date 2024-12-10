/**
* 仓库库区--》仓库库位信息同步
* 描述: 1、WMS->TMS; wms系统把仓库地址信息同步到TMS系统
* @param $
* @auth hss 20241106
*/
httpHandlers.warehouse_address = {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========warehouse_address");
        var logMap = common.hashMap();
        var jsonText;//接收参数
        //返回报文map
        var dataMap = common.hashMap();
        var respData = common.hashMap()
        try {
            var map = common.hashMap();
            //获取上游IPAAS传输过来的仓库库位信息
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
            logger.info("==============jsonText================" + jsonText)
            //增加报文原始信息存储
            if (common.isNullOrEmptyNew(jsonText)) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.httpHandlers.message_is_null")
            }
            var row = JSON.parse(jsonText);
            //=========获取json中的参数============
            var SyncIdentifier = row.sync_identifier;//同步标识符
            var LocationXid = row.location_xid;	//仓库编码
            var LocationName = row.location_name;//仓库名称
            var PutawayZone = row.PUTAWAYZONE;//库区编码
            var descr = row.DESCR;//库区名称
            var isActive = row.is_active;//是否启用
            var type = row.type;//类型
            var country = row.country;//国家
            var province = row.province;//省份
            var city = row.city;//城市
            var district  = row.district;//区县
            var description = row.Description;//详细地址
         //检查数据是否为空，因数据必填
        if (common.isNullOrEmptyNew(LocationXid)) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.warehouse_address.locationXid")
          }else if (common.isNullOrEmptyNew(SyncIdentifier)) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.warehouse_address.syncIdentifier")
          }else if (common.isNullOrEmptyNew(LocationName)) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.warehouse_address.locationName")
          }else if (common.isNullOrEmptyNew(isActive)) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.warehouse_address.isActive")
          }else if (common.isNullOrEmptyNew(PutawayZone)) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.warehouse_address.putawayzone")
          }else if (common.isNullOrEmptyNew(descr)) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.warehouse_address.descr")
          }else if (isActive != 'Y' && isActive != 'N') {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.warehouse_address.isActive_err")
          }else if (common.isNullOrEmptyNew(type)) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.warehouse_address.type")
          }else if (common.isNullOrEmptyNew(country)) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.warehouse_address.country")
          }else if (common.isNullOrEmptyNew(province)) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.warehouse_address.province")
          }else if (common.isNullOrEmptyNew(description)) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.warehouse_address.description")
          }
         //===========更新标识信息，业务判断============
         // 3、根据同步标识符执行操作
         if(isActive=='Y'){isActive=1}else{isActive=0}
        var warehouseData = $.queryService.select("md_location").eq("code",PutawayZone).count();
         var args= [PutawayZone];
         var warehouseMap = common.hashMap();//仓库map
         var wmsMap = common.hashMap();//库区map
            wmsMap.put("is_active",isActive); //是否启用
            wmsMap.put("data_source","MDM");//数据来源
            wmsMap.put("country",country); //国家
            wmsMap.put("province",province); //省份
            wmsMap.put("city",city); //城市
            wmsMap.put("district",district); //区县
            wmsMap.put("description",description); //详细地址
            warehouseMap.putAll(wmsMap);//相同参数赋值仓库map
         if ("I".equals(SyncIdentifier)){//新增
            if (warehouseData > 0) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.warehouse_address.new_err", args, "默认内容");                   

              }else {
                  //新增库位信息
                  wmsMap.put("type","warehouse_area"); //仓库类别:库区(warehouse_area)
                  wmsMap.put("code",PutawayZone); //库区编码
                  wmsMap.put("name",descr); //库区名称
                  wmsMap.put("warehouse_code",LocationXid); //所属仓库代码
                  wmsMap.put("warehouse_name",LocationName); //所属仓库名称
                  wmsMap.put("time_zone","Asia/Shanghai"); //时区
                  wmsMap.put("warehouse_type",type); //类型
                $.queryService.insert("md_location",wmsMap);

                //新增仓库信息，查询仓库是否存在
                var locationList=$.queryService.select("md_location").eq("code",LocationXid).count()
                if(locationList==0){
                    //新增仓库信息
                     warehouseMap.put("type","warehouse"); //仓库类别:仓库(warehouse)
                     warehouseMap.put("code",LocationXid); //仓库编码
                     warehouseMap.put("name",LocationName); //仓库名称
                    $.queryService.insert("md_location",warehouseMap);
                }
             
             }
         }else if("U".equals(SyncIdentifier)){//更新
             //更新库位信息
             wmsMap.put("type","warehouse_area"); //仓库类别:库区(warehouse_area)
             wmsMap.put("code",PutawayZone); //库区编码
             wmsMap.put("name",descr); //库区名称
             wmsMap.put("warehouse_code",LocationXid); //所属仓库代码
             wmsMap.put("warehouse_name",LocationName); //所属仓库名称
             wmsMap.put("time_zone","Asia/Shanghai"); //时区
             wmsMap.put("warehouse_type",type); //类型
            //更新时，不存在则执行插入操作,插入仓库
            if (warehouseData <= 0) {
               $.queryService.insert("md_location",wmsMap);
            }else{
                $.queryService.createUpdate("md_location").set(wmsMap).eq("code", PutawayZone).update(); 
            }

             //更新仓库信息，查询仓库是否存在
             var locationList=$.queryService.select("md_location").eq("code",LocationXid).count()
               //新增更新仓库信息
               warehouseMap.put("type","warehouse"); //仓库类别:仓库(warehouse)
               warehouseMap.put("code",LocationXid); //仓库编码
               warehouseMap.put("name",LocationName); //仓库名称
             if(locationList==0){
                 $.queryService.insert("md_location",warehouseMap);
             }else{
                $.queryService.createUpdate("md_location").set(warehouseMap).eq("code", LocationXid).update(); 
             }

         }else if("D".equals(SyncIdentifier)){//删除/作废
            if (warehouseData <= 0) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.warehouse_address.delete_err", args, "默认内容");                   
            }else{
                $.queryService.createUpdate("md_location").set("is_active","N").eq("code",PutawayZone).update();
            }
         }else{
            throw $.getProject().getMessageSourceAccessor().getMessage("response.warehouse_address.syncIdentifier_err")
         }
            //定义返回数据参数
             dataMap.put("code",'200');
             dataMap.put("msg",'success');
             dataMap.put("data",'');
            respData.put("result", dataMap);
            //返回报文
            httpResponse.addHeader('Content-Type', 'application/json');
            httpResponse.writer.println(common.toJson(respData));
            
     } catch (e) {
            logger.info("错误信息~~~~~~~~~~~~~~~~~~~~~" + e);
            //构造返回数据
             dataMap.put("code","400");
             dataMap.put("msg","fail");
             dataMap.put("data",e);
            respData.put("result", dataMap);
            httpResponse.writer.println(common.toJson(respData));
        }
     //调用过公共日志接口方法
     common.insertInterfaceLogCommon ($,"tm_interface_log","warehouse_address","仓库库区信息同步",jsonText,respData,"MDM")
    }
}
httpHandlers.warehouse_address.user = "DEFAULT.ADMIN"
httpHandlers.warehouse_address.transaction = true
