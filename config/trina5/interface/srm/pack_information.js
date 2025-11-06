function logmsg(msg) {
    common.getLogger("****************pack_information.js****************").info(msg);
}
/**
* 装箱资料--SRM装箱资料表下放接口
* 描述: 1、SRM->IPAAS->TMS; IPAAS下放装箱资料以及明细等数据
* @param $
* @auth hss 20241114
*/
httpHandlers.pack_information= {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========pack_information");
        var jsonText;//接收参数
        //返回报文map
        var respData = common.hashMap()
       try {
         $.doInNewTransaction(function (status) {
            var map = common.hashMap();
            //获取上游IPAAS传输过来的仓库库位信息
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
            //增加报文原始信息存储
            if (common.isNullOrEmptyNew(jsonText)) {
               throw "报文信息为空";
            }
            logger.info("jsonText============:"+jsonText)
            var row = JSON.parse(jsonText);
            //=========获取json中的参数============
            var syncIdentifier = row.syncIdentifier;//同步标识
            var srmId = row.srmId;//SRM唯一标识
            var palletNumber = row.palletNumber;//系统单据号-托盘号
            var businessType = row.businessType;//业务类型
            var projectCode = row.projectCode;//项目编码
            var projectName = row.projectName;//项目名称
            var batchNo = row.batchNo;//批次
            var siteNo = row.siteNo;//地块
            var supplier = row.supplier;//供应商
            var sourceLocationName = row.sourceLocationName;//提货地址
            var number = row.number;//集装箱/车数
            var equipment = row.equipment;//车型/箱型
            var packageType = row.packageType;//包装类型
            var totalWeight = row.totalWeight;//毛重/按件
            var volumePerPallet = row.volumePerPallet;//体积
            var length = row.length;//长
            var width = row.width;//宽
            var height = row.height;//高
            var plasticPackagingMaterial= row.plasticPackagingMaterial;//塑料包材含量
            var attribute1 = row.attribute1;//备用字段
            var attribute2 = row.attribute2;//备用字段
            var attribute3 = row.attribute3;//备用字段
            var qty = row.qty;//件数
            var packingListNo = row.packingListNo;//装箱单号
            var specification = row.specification;//规格
            var DataList = row.data;//明细数据
            logger.info("=====palletNumber===="+palletNumber)
            //判断数据是否为空
            if (common.isNullOrEmptyNew(srmId)) {
               throw "SRM唯一标识不能为空";
            } else if(common.isNullOrEmptyNew(palletNumber)){
               throw "托盘号不能为空";
            }else if(common.isNullOrEmptyNew(businessType)){
               throw "业务类型不能为空";
            }else if(common.isNullOrEmptyNew(projectName)){
                throw "项目名称不能为空";
             }else if(common.isNullOrEmptyNew(packageType)){
                throw "包装类型不能为空";
             }else if(common.isNullOrEmptyNew(length)){
                throw "长不能为空";
             }else if(common.isNullOrEmptyNew(width)){
                throw "宽不能为空"
             }else if(common.isNullOrEmptyNew(height)){
                throw "高不能为空";
             }else if(common.isNullOrEmptyNew(sourceLocationName)){
                throw "供应商提货地址不能为空";
             }else if(common.isNullOrEmptyNew(qty)){
               throw "件数不能为空";
            }
         //时间转换
        var requiresDelivery = row.requiresDelivery;//采购要求交期
          if(!common.isNullOrEmpty(row.requiresDelivery) && row.requiresDelivery.length<=10){
             requiresDelivery = row.requiresDelivery+" 00:00:00";
          }
          //logger.info("requiresDelivery=="+row.requiresDelivery)
           
         //===========更新标识信息，业务判断============
         var gkMap = common.hashMap();
              gkMap.put("srm_id",srmId); //SRM唯一标识
              gkMap.put("pallet_number",palletNumber); //系统单据号-托盘号
              gkMap.put("project_code",projectCode); //项目编码
              gkMap.put("project_name",projectName); //项目名称
              gkMap.put("batch_no",batchNo); //批次
              gkMap.put("site_no",common.isNullOrEmptyNew(siteNo)==true?"":siteNo); //地块
              gkMap.put("supplier",supplier); //供应商
              gkMap.put("source_destination",sourceLocationName); //提货地址(详细地址)
              gkMap.put("number",number); //集装箱/车数
              gkMap.put("equipment",equipment);//车型/箱型
              gkMap.put("package_type",packageType); //包装类型
              gkMap.put("total_weight",totalWeight); //毛重/按件
              gkMap.put("volume_per_pallet",volumePerPallet); //体积
              gkMap.put("length",length); //长
              gkMap.put("width",width);//长
              gkMap.put("height",height);//高
              gkMap.put("plastic_packaging_material",plasticPackagingMaterial);//塑料包材含量
              gkMap.put("data_source","SRM");//数据来源
              gkMap.put("execute_bu","TBU");//默认bo
              gkMap.put("qty",qty);//件数,默认1
              gkMap.put("packing_list_no",packingListNo);//件数,默认1
              gkMap.put("requires_delivery",row.requiresDelivery==null?"":common.parseDateTime(requiresDelivery, "yyyy-MM-dd HH:mm:ss"));//采购要求交期

              if(common.isNullOrEmptyNew(specification)){
                gkMap.put("specification",length+"*"+width+"*"+height);//规格
              }else{
                gkMap.put("specification",specification);//规格
              }

              //判断订单类型
              var orderType="";
              if(businessType.indexOf("国内") !== -1){
                  orderType="国内支架"
              }
               if(businessType.indexOf("国外") !== -1){
                  orderType="国际支架"
              }
               gkMap.put("order_type",orderType); //业务类型
              //===获取总净重===
              common.pack_information_totle($, DataList, gkMap);
              //根据同步标识，进行更新或者新增
              logger.info("syncIdentifier========="+syncIdentifier)
              var mianId;//主表id
              var dataM = $.queryService.select("tm_pack_information").eq("srm_id",srmId).findAll();
              if(syncIdentifier=="I"){//==新增==
                  if(dataM.size()>0){
                      throw "新增状态下，托盘号已存在";
                  }
                  gkMap.put("is_already","未绑定");
                $.queryService.insert("tm_pack_information",gkMap);
                mianId=gkMap.id;
              }else if(syncIdentifier=="U"){//==更新==
                  if(dataM.size()==0){
                     throw "更新状态下，托盘号不存在，请先发送新增";
                  }else{
                     if(dataM.get(0).is_already=="已绑定"){
                         throw "该条数据, 在TMS系统已经匹配发放通知单,无法更新!";
                     }
                  }
                  gkMap.put("is_already","未绑定");
                  for (var key in gkMap){
                      dataM[0].put(key,gkMap.get(key))
                  }
                $.queryService.update("tm_pack_information",dataM[0])
                //更新状态下: 明细是重新发送，原数据需要全部删除。重新插入。
                $.queryService.delete("tm_pack_information_line").eq("pack_information_id", dataM.get(0).id).execute();
                mianId=dataM.get(0).id;
              }else if(syncIdentifier=="D"){
                logger.info("1111========="+syncIdentifier)
                  if(dataM.size()==0){
                     throw "该条数据, 在TMS系统不存在,无法删除!";
                  }
                  if(dataM.size()>0){
                     if(dataM.get(0).is_already=="已绑定"){
                         throw "该条数据, 在TMS系统已经匹配发放通知单,无法删除!";
                     }
                  }
                $.queryService.delete("tm_pack_information_line").eq("pack_information_id", dataM.get(0).id).execute();
                $.queryService.delete("tm_pack_information").eq("id", dataM.get(0).id).execute();
              }else{
                 throw 'syncIdentifier标识错误!'
              }
              logger.info("====mianId====="+mianId)
             //====明细数据=====
             if(syncIdentifier!="D"){
                  DataList.forEach(function(row){
                     if(common.isNullOrEmptyNew(row.lineId)){
                        throw "行id不能为空";
                     }else if(common.isNullOrEmptyNew(row.itemGoods)){
                        throw "料号不能为空";
                     }else if(common.isNullOrEmptyNew(row.qty)){
                        throw "数量不能为空";
                     }else if(common.isNullOrEmptyNew(row.nw)){
                        throw "净重不能为空";
                     }else if(common.isNullOrEmptyNew(row.gw)){
                        throw "毛重不能为空";
                     }else if(common.isNullOrEmptyNew(row.weightPer)){
                        throw "单支重量不能为空";
                     }
                     var detailMap = common.hashMap();
                           detailMap.put("line_id",row.lineId);//行
                           detailMap.put("product_name",row.productName);//料号（货物品名）
                           detailMap.put("item_goods",row.itemGoods);//零件号
                           detailMap.put("packing_specification",row.packingSpecification);//包装规格
                           detailMap.put("weight_per",row.weightPer);//单支重量
                           detailMap.put("qty",row.qty);//数量
                           detailMap.put("net_weight",row.nw);//净重
                           detailMap.put("gross_weight",row.gw);//毛重
                           detailMap.put("data_source","SRM");//数据来源
                           detailMap.put("pack_information_id",mianId);//主表关联
                     $.queryService.insert("tm_pack_information_line",detailMap);

                  });
             }
             
        })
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
    common.insertInterfaceLogCommon ($,"tm_interface_log","pack_information","SRM装箱资料接口下放",jsonText,respData,"SRM")
    }
}
httpHandlers.pack_information.user = "DEFAULT.ADMIN"
httpHandlers.pack_information.transaction = true

//获取总净重
common.pack_information_totle = function ($, list, gkMap) {
   var totle=0;
   var line_total_qty=0;
   list.forEach(function(row){
      totle= parseFloat(totle) + parseFloat(row.nw);//净重
      line_total_qty=parseFloat(line_total_qty)+parseFloat(row.qty)
   })
   gkMap.put("net_weight",totle);//总净重
   gkMap.put("line_total_qty",line_total_qty);//明细总数量
}



/**
* 
* 描述: 1、TMS->IPAAS->SRM;
* @param $ 取消回退装箱资料表
* @auth hss 20241227
*/
common.cancel_pack_information_srm = function ($,  rows) {
      var palletList = common.arrayList();
      var sendMap =common.hashMap();
      var ids = common.arrayList();
      //循环获取数据调用接口
      rows.forEach(function(row){
         if(row.is_already=="已绑定"){
            throw "托盘["+row.pallet_number+"]在TMS系统已经匹配发放通知单,无法删除!"; 
         } 
        palletList.add(row.pallet_number)
        ids.add(row.id);
     })
     sendMap.put("palletNos",palletList);
     logger.info("sendMap============"+common.toJson(sendMap))
    //调用接口
    var result = $.getSpringBean("AdapterProtocolService").output("", "srm_cancel_pack_information", sendMap); 
     //{"code":"0000","data":null,"detailInfo":null,"error":null,"extra":null,"message":null,"pager":null,"success":true}
      result= JSON.parse(result); 
     if(result.success==true){
        result.code="200"
         $.queryService.createUpdate("tm_pack_information").set("is_already", "已回退").in("id",ids).update();
      }
     //调用过公共日志接口方法
    common.insertInterfaceLogCommon ($,"tm_interface_log","srm_cancel_pack_information","TBU-SRM回退装箱资料接口", common.toJson(sendMap), result, "SRM")
}

//回退srm
actions.cancel_pack_srm_update = function($, namespace, request, response) {
    logger.info("===================回退srm========================")
    var actionData = request.body;
    var rows = actionData.selectedRows;
   common.cancel_pack_information_srm ($,  rows);
}

//srm装箱资料导入-action
actions.pack_information_import_action = function ($,ns,request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    var row;
    var line;
    var message='';
    //对每一条数据进行操作
    for (var i = 0; i < rows.length; i++) {
        row=rows[i].header //头数据
        logmsg("====头数据为"+common.toJson(row))

        line=rows[i].lines.rows //明细数据
        logmsg("====明细数据为"+common.toJson(line))
        var _row_nums = null;
        var line_total_qty=0
        var total_weight=0
        for (var j = 0; j < line.length; j++) {
            if (!common.isNullOrEmpty(line[j]._row_num)) {
                if (_row_nums == null) {
                    _row_nums = (line[j]._row_num + 1);
                }else {
                    _row_nums = _row_nums + '/' + (line[j]._row_num + 1);
                }
            }
            line[j].gross_weight=line[j].gross_weight/row.qty
            line[j].qty=line[j].qty/row.qty
            line_total_qty=parseFloat(line_total_qty)+parseFloat(line[j].qty)
            logmsg("====明细qty为"+line[j].qty)
            logmsg("====line_total_qty为"+line_total_qty)
            total_weight+=line[j].gross_weight
        }
        var number=row.qty
        row.import_pallet_number=row.pallet_number
        row.line_total_qty=line_total_qty
        row.total_weight=total_weight
        logmsg("====明细总数量为"+row.line_total_qty)
        if(isNaN(number)){
            throw '第'+(_row_nums)+'行件数必须为数字';
        }else if(number<=0){
            throw '第'+(_row_nums)+'行件数必须大于0';
        }
        //处理头region和合同PI不赋值的问题
        //执行新增
        try {
            /*var insert_map=common.hashMap() //插入的map构造
            insert_map.put("header",row)
            insert_map.put("lines",line)*/
            for(var n=0 ;n < number; n++){
                logmsg("==我是循环"+n)
                var map = common.hashMap();
                var header_map=common.hashMap()
                header_map.putAll(row)
                logmsg("==我是header_map"+common.toJson(header_map))
                map.put("header",header_map)
                logmsg("==现在的map为"+common.toJson(map))
                var line_list=common.arrayList()
                var line_maps=common.hashMap()
                logmsg("==line_list"+common.toJson(line_list))
                line.forEach(function (line_item) {
                   logmsg("==line_item为"+common.toJson(line_item))
                   var line_map=common.hashMap()
                   line_map.putAll(line_item)
                   logmsg("==line_map为"+common.toJson(line_map))
                    line_list.add(line_map)
                    logmsg("==line_list为"+common.toJson(line_list))
                })
                line_maps.put("rows",line_list)
                map.put("lines",line_maps)
                logmsg("==最后的map为"+common.toJson(map))
                logmsg("==我是line_list"+common.toJson(line_list))
                logmsg("导入之前的数据为"+common.toJson(map))
                $.queryService.insert("tm_pack_information_query", map)
            }
        } catch (e) {
            logmsg("报错为"+e)
            if (!common.isNullOrEmpty(e)) {
                message+=e+";"
            }
        }
    }
    if (!common.isNullOrEmpty(message)) {
        throw message
    } else {
        response.message = '导入完成'
    }
}