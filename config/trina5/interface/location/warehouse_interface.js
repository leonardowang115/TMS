/**
* 仓库库区--》仓库库区信息同步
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
          $.doInNewTransaction(function (status) {
            var map = common.hashMap();
            //获取上游IPAAS传输过来的仓库库区信息
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
            logger.info("==============jsonText================" + jsonText)
            //增加报文原始信息存储
            if (common.isNullOrEmptyNew(jsonText)) {
               throw "报文信息为空";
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
            throw "仓库编码不能为空";
          }else if (common.isNullOrEmptyNew(SyncIdentifier)) {
            throw "同步标识不能为空";
          }else if (common.isNullOrEmptyNew(LocationName)) {
            throw "仓库名称不能为空";
          }else if (common.isNullOrEmptyNew(isActive)) {
            throw "是否启用不能为空";
          }else if (common.isNullOrEmptyNew(PutawayZone)) {
            throw "库区编码不能为空";
          }else if (common.isNullOrEmptyNew(descr)) {
            throw "库区名称不能为空";
          }else if (isActive != 'Y' && isActive != 'N') {
            throw "是否启用填写错误";
          }else if (common.isNullOrEmptyNew(type)) {
            throw "类型不能为空";
          }else if (common.isNullOrEmptyNew(country)) {
            throw "国家不能为空";
          }else if (common.isNullOrEmptyNew(province)) {
            throw "省份不能为空";
          }else if (common.isNullOrEmptyNew(description)) {
            throw "详细地址不能为空";
          }
         //===========更新标识信息，业务判断============
         // 3、根据同步标识符执行操作
         if(isActive=='Y'){isActive=1}else{isActive=0}
         //根据库区名称+所属仓库代码来判断唯一性
        var warehouseData = $.queryService.select("md_location").eq("code",PutawayZone).eq("warehouse_code",LocationXid).eq("type","warehouse_area").count();
         var args= [PutawayZone];
         var warehouseMap = common.hashMap();//仓库map
         var wmsMap = common.hashMap();//库区map
            wmsMap.put("is_active",isActive); //是否启用
            wmsMap.put("data_source","WMS");//数据来源
            wmsMap.put("country",country); //国家
            wmsMap.put("province",province); //省份
            wmsMap.put("city",city); //城市
            wmsMap.put("district",district); //区县
            wmsMap.put("description",description); //详细地址
            warehouseMap.putAll(wmsMap);//相同参数赋值仓库map
         if ("I".equals(SyncIdentifier)){//新增
            if (warehouseData > 0) {
                throw "新增状态下，库区编码已存在["+PutawayZone+"]";  
              }else {
                var warehouseId="";
                  //新增仓库信息，查询仓库是否存在
                  var locationList=$.queryService.select("md_location").eq("code",LocationXid).eq("type","warehouse").findAll("id");
                  if(locationList.size()==0){
                      //新增仓库信息
                       warehouseMap.put("type","warehouse"); //仓库类别:仓库(warehouse)
                       warehouseMap.put("code",LocationXid); //仓库编码
                       warehouseMap.put("name",LocationName); //仓库名称
                       warehouseMap.put("srm_status","I");//SRM状态
                      $.queryService.insert("md_location",warehouseMap);
                      //获取仓库id
                      warehouseId = warehouseMap.id;
                  }else{
                     warehouseId = locationList.get(0).id
                  }

                  //新增库区信息
                  wmsMap.put("type","warehouse_area"); //仓库类别:库区(warehouse_area)
                  wmsMap.put("code",PutawayZone); //库区编码
                  wmsMap.put("name",descr); //库区名称
                  wmsMap.put("warehouse_id",warehouseId); //所属仓库id
                  wmsMap.put("warehouse_code",LocationXid); //所属仓库代码
                  wmsMap.put("warehouse_name",LocationName); //所属仓库名称
                  wmsMap.put("time_zone","Asia/Shanghai"); //时区
                  wmsMap.put("warehouse_type",type); //类型
                  wmsMap.put("srm_status","I");//SRM状态
                $.queryService.insert("md_location",wmsMap);

             }
         }else if("U".equals(SyncIdentifier)){//更新
            var warehouseIdu="";
            //更新仓库信息，查询仓库是否存在
            var locationList=$.queryService.select("md_location").eq("code",LocationXid).eq("type","warehouse").findAll("id");
            //新增更新仓库信息
            warehouseMap.put("type","warehouse"); //仓库类别:仓库(warehouse)
            warehouseMap.put("code",LocationXid); //仓库编码
            warehouseMap.put("name",LocationName); //仓库名称
            warehouseMap.put("srm_status","U");//SRM状态
           if(locationList.size()==0){
              $.queryService.insert("md_location",warehouseMap);
              //获取仓库id
              warehouseIdu = warehouseMap.id;
           }else{
              $.queryService.createUpdate("md_location").set(warehouseMap).eq("code", LocationXid).eq("type","warehouse").update(); 
              warehouseIdu = locationList.get(0).id
           }

             //更新库区信息
             wmsMap.put("type","warehouse_area"); //仓库类别:库区(warehouse_area)
             wmsMap.put("code",PutawayZone); //库区编码
             wmsMap.put("name",descr); //库区名称
             wmsMap.put("warehouse_id",warehouseIdu); //所属仓库id
             wmsMap.put("warehouse_code",LocationXid); //所属仓库代码
             wmsMap.put("warehouse_name",LocationName); //所属仓库名称
             wmsMap.put("time_zone","Asia/Shanghai"); //时区
             wmsMap.put("warehouse_type",type); //类型
             wmsMap.put("srm_status","U");//SRM状态
            //更新时，不存在则执行插入操作,插入仓库
            if (warehouseData <= 0) {
               $.queryService.insert("md_location",wmsMap);
            }else{
                $.queryService.createUpdate("md_location").set(wmsMap).eq("code", PutawayZone).eq("warehouse_code",LocationXid).eq("type","warehouse_area").update(); 
            }

            

         }else if("D".equals(SyncIdentifier)){//删除/作废
            if (warehouseData <= 0) {
                throw "删除状态下，库区编码不存在["+PutawayZone+"]";               
            }else{
                $.queryService.createUpdate("md_location").set("is_active","N").eq("code",PutawayZone).eq("warehouse_code",LocationXid).eq("type","warehouse_area").update();
            }
         }else{
            throw "同步标识错误";
         }
        });
            //定义返回数据参数
             dataMap.put("code","200");
             dataMap.put("msg",'success');
             dataMap.put("data",'');
            respData.put("result", dataMap);
            //返回报文
            httpResponse.addHeader('Content-Type', 'application/json');
            httpResponse.writer.println(common.toJson(respData));
            respData.put("code", "200");
            
     } catch (e) {
            logger.info("错误信息~~~~~~~~~~~~~~~~~~~~~" + e);
            //构造返回数据
             dataMap.put("code","400");
             dataMap.put("msg","fail");
             dataMap.put("data",e);
            respData.put("result", dataMap);
            httpResponse.addHeader('Content-Type', 'application/json');
            httpResponse.writer.println(common.toJson(respData));
            respData.put("code", "400");
        }
     //调用过公共日志接口方法
     common.insertInterfaceLogCommon ($,"tm_interface_log","warehouse_address","仓库库区信息同步",jsonText,respData,"WMS")
    }
}
httpHandlers.warehouse_address.user = "DEFAULT.ADMIN"
httpHandlers.warehouse_address.transaction = true
