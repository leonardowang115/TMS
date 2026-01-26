var HSSFSheet = Java.type("org.apache.poi.hssf.usermodel.HSSFSheet");
var HSSFRow =Java.type("org.apache.poi.hssf.usermodel.HSSFRow");
var HSSFRichTextString =Java.type("org.apache.poi.hssf.usermodel.HSSFRichTextString");
var HSSFFont =Java.type("org.apache.poi.hssf.usermodel.HSSFFont");
var HSSFDataFormat =Java.type("org.apache.poi.hssf.usermodel.HSSFDataFormat");
var HSSFCellStyle =Java.type("org.apache.poi.hssf.usermodel.HSSFCellStyle");
var HSSFCell =Java.type("org.apache.poi.hssf.usermodel.HSSFCell");
var HSSFWorkbook =Java.type("org.apache.poi.hssf.usermodel.HSSFWorkbook");
var CellRangeAddress =Java.type("org.apache.poi.ss.util.CellRangeAddress");
var RegionUtil = Java.type("org.apache.poi.ss.util.RegionUtil");
var CellRangeAddressList = Java.type("org.apache.poi.ss.util.CellRangeAddressList");
var BorderStyle = Java.type("org.apache.poi.ss.usermodel.BorderStyle");
var HorizontalAlignment=Java.type("org.apache.poi.ss.usermodel.HorizontalAlignment");
var VerticalAlignment= Java.type("org.apache.poi.ss.usermodel.VerticalAlignment");
var FillPatternType=Java.type("org.apache.poi.ss.usermodel.FillPatternType");
var Font=Java.type("org.apache.poi.ss.usermodel.Font");
var IndexedColors=Java.type("org.apache.poi.ss.usermodel.IndexedColors");

/**
* srm导入国际
* 描述: 1、srm国际支架发货通知单导入
* @param $
* @auth hss 20241120
*/
actions.tm_srm_shipping_advice_import_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》srm国际支架发货通知单导入========================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
    //对数据进行循环操作
    for (var i = 0; i < rows.length; i++) {
        var insertMap=common.hashMap();//插入的map构造
        var row=rows[i].header //头数据
        var line=rows[i].lines.rows //明细数据
        var number=i+1;
        var destName="",destId="";destDetail="";
          var requiresDelivery = common.formatDateTime(row.requires_delivery, 'yyyy-MM-dd');
              logger.info("requiresDelivery==="+requiresDelivery)
           //查询头信息是否存
           var shipDate =$.queryService.select("tm_srm_shipping_advice_join").eq("project_code", row.project_code)
                                   .and(" TRUNC(tm_srm_shipping_advice_join.requires_delivery + INTERVAL '8' HOUR) = to_date('"+requiresDelivery+"','yyyy-MM-dd') ").eq("order_type",row.order_type).count();

            if(shipDate >0){
                 var args =[number,row.project_code,row.batch_no];
                 throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_srm_shipping_advice_import_ac.repeat", args, "默认内容");
            } else{
                //根据销字段售路径截取第一个“-”前面的做为账套(发货通知增加账套字段)
                var newAcSet;
                if(row.sales_route!=null && row.sales_route!=""){
                  if(row.sales_route.indexOf("→") !== -1){
                    newAcSet = row.sales_route.split('→')[0];
                  }else{
                    newAcSet = row.sales_route.split('-')[0];
                  }
                    row.put("new_ac_set",newAcSet);
                }
                 //判断提货地是否存在(详细地址)12/03
                 var orgLocation=null;
                 if(row.dest_detail!=null && row.dest_detail!=""){
                     orgLocation = $.queryService.select("md_location").eq("description",row.dest_detail).findAll();
                    if(orgLocation.size()==0){
                        var args= [number,row.dest_detail];
                      throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_srm_shipping_advice_import_ac.dest", args, "默认内容");
                    }else{
                        destId=orgLocation.get(0).id;
                        destName=orgLocation.get(0).name;
                        destDetail=row.dest_detail;
                     //查询联系人
                     var contList =$.queryService.select("md_contact").eq("location_id",orgLocation.get(0).id).findAll();
                        row.put("dest_id",destId);
                        row.put("dest_name",destName);
                        row.put("dest_detail",destDetail);
                        row.put("dest_contact",contList.size()==0?"":contList.get(0).name);
                        row.put("phone",contList.size()==0?"":contList.get(0).phone);
                        row.put("email",contList.size()==0?"":contList.get(0).email);
                    }
                 }

                var totleVolume=0,totleWeight=0;totlePlastic=0;
                var lineMap=common.hashMap();//明细map
                lineMap.put("rows",line);
                insertMap.put("header",row);//头
                insertMap.put("lines",lineMap);//明细
                logger.info("导入之前的数据为==="+common.toJson(insertMap))
                //查询明细和头数据
                $.queryService.insert("tm_srm_shipping_advice_query", insertMap);
               //查询客户信息进行写入明细
               var customerDate =$.queryService.select("md_customer_query").eq("name", row.customer_name).findAll();
              //=====导入之后，根据头表信息：项目+采购要求交期, 匹配srm装箱资料表的信息。

              var packDate =$.queryService.select("tm_pack_information_query").eq("project_code", row.project_code).eq("is_already","未绑定").eq("order_type",row.order_type)
                                                 .and(" TRUNC(tm_pack_information_query.requires_delivery + INTERVAL '8' HOUR) = to_date('"+requiresDelivery+"','yyyy-MM-dd') ").findAll();
              packDate.forEach(function(aux){
                  aux.put("sale_notices_id",row.id);
                  aux.put("business_type",row.business_type);
                  aux.put("customer_id",customerDate.size()>0?customerDate.get(0).id:"");
                  aux.put("customer_name",row.customer_name);//客户名称
                  aux.put("sales_route",row.sales_route);//销售路径
                  aux.put("new_ac_set",newAcSet);//账套
                  //aux.put("dest_location_id",destId);//目的地
                  //aux.put("dest_location_name",destName);
                  //aux.put("dest_location_description",destDetail);
                  aux.put("pi_number",row.pi_number)//合同号
                 $.queryService.insert("tm_srm_packing", aux);
                //查询装箱资料明细数
                var data =$.queryService.select("tm_pack_information_line").eq("pack_information_id", aux.id).findAll();
                $.queryService.batchInsert("tm_srm_packing_line", data); //插入明细
                 //==更新原表====
                 $.queryService.createUpdate("tm_pack_information").set("sale_notices_id", row.id).set("is_already", "已绑定")
                       .eq("id", aux.id).update();
               //求和
                totleWeight += aux.total_weight;
                totleVolume += aux.volume_per_pallet;
                totlePlastic += aux.plastic_packaging_material;
              });
              logger.info("insertMap============="+insertMap.header.id)
              //===更新重量体积====
              var upMap = common.hashMap();
              upMap.put("totle_weight",totleWeight);//总重量
              upMap.put("total_volume",totleVolume);//总体积
              upMap.put("totle_plastic_packaging",totlePlastic);//总塑料包材含量
              $.queryService.createUpdate("tm_srm_shipping_advice").set(upMap).eq("id", insertMap.header.id).update()
            }
       }
}

/**
* srm导入国内
* 描述: 1、srm国内支架发货通知单导入
* @param $
* @auth hss 20241122
*/
actions.tm_srm_shipping_advice_domestic_import_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》srm国内支架发货通知单导入========================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
    //对数据进行循环操作
    for (var i = 0; i < rows.length; i++) {
        var insertMap=common.hashMap();//插入的map构造
        var row=rows[i].header //头数据
        var number=i+1;
        var destName="",destId="";destDetail="";
            //时间转换
              var requiresDelivery = common.formatDateTime(row.requires_delivery, 'yyyy-MM-dd');
              logger.info("requiresDelivery==="+requiresDelivery)
           //查询头信息是否存
           var shipDate =$.queryService.select("tm_srm_shipping_advice_join").eq("project_code", row.project_code)
                                   .and(" TRUNC(tm_srm_shipping_advice_join.requires_delivery + INTERVAL '8' HOUR) = to_date('"+requiresDelivery+"','yyyy-MM-dd') ").eq("order_type",row.order_type).count();

            if(shipDate >0){
                var args =[number,row.project_code,row.batch_no];
                 throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_srm_shipping_advice_import_ac.repeat", args, "默认内容");
            } else{
                 //判断提货地是否存在(详细地址)12/03
                 var orgLocation=null;
                 if(row.dest_detail!=null && row.dest_detail!=""){
                     orgLocation = $.queryService.select("md_location").eq("description",row.dest_detail).findAll();
                    if(orgLocation.size()==0){
                        var args= [number,row.dest_detail];
                      throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_srm_shipping_advice_import_ac.dest", args, "默认内容");
                    }else{
                        destId=orgLocation.get(0).id;
                        destName=orgLocation.get(0).name;
                        destDetail=row.dest_detail;
                        row.put("dest_id",destId);
                        row.put("dest_name",destName);
                        row.put("dest_detail",destDetail);
                    }
                }

             var totleVolume=0,totleWeight=0;totlePlastic=0;
                insertMap.put("header",row);//头
                logger.info("导入之前的数据为==="+common.toJson(insertMap))
                //查询明细和头数据
                $.queryService.insert("tm_srm_shipping_advice_query", insertMap);
                //查询客户信息进行写入明细
                var customerDate =$.queryService.select("md_customer_query").eq("name", row.customer_name).findAll();
                if(customerDate.size()>0){
                    var contatcs_list=$.queryService.select("md_contact").eq("party_id",customerDate[0].id).eq("name", row.dest_contact).findAll();
                    if(contatcs_list.size()>0){
                        //该客户存在联系人,不需要使用导入的联系人
                    }else{
                        //新增联系人
                        var contactMap = common.hashMap();
                        var contact_code = $.businessNumberService.generateByCode("contact_code");
                        contactMap.put("party_id",customerDate[0].id);
                        contactMap.put("type","party_contact");
                        contactMap.put('data_source',"SRM");//数据来源
                        contactMap.put("code",contact_code);
                        contactMap.put("name",row.dest_contact);
                        contactMap.put("phone",row.phone);
                        contactMap.put("is_active",'1');
                        contactMap.put("cmbu",'1');
                        contactMap.put("tbu",'1');
                        contactMap.put("mmbu",'1');
                        contactMap.put("esbu",'1');
                        $.queryService.insert("md_contact",contactMap);
                    }
                }
              //=====导入之后，根据头表信息：项目+采购要求交期, 匹配srm装箱资料表的信息。
              var packDate =$.queryService.select("tm_pack_information_query").eq("project_code", row.project_code).eq("is_already","未绑定").eq("order_type",row.order_type)
                                       .and(" TRUNC(tm_pack_information_query.requires_delivery + INTERVAL '8' HOUR) = to_date('"+requiresDelivery+"','yyyy-MM-dd') ").findAll();
             logger.info("packDate=============="+packDate.size())
             packDate.forEach(function(aux){
                  aux.put("sale_notices_id",row.id);
                  aux.put("business_type",row.business_type);
                  aux.put("customer_id",customerDate.size()>0?customerDate.get(0).id:"");//客户
                  aux.put("customer_name",row.customer_name);//客户名称
                  aux.put("new_ac_set",row.new_ac_set);//账套
                  aux.put("dest_location_id",destId);//目的地
                  aux.put("dest_location_name",destName);
                  aux.put("dest_location_description",destDetail);
                  aux.put("cost_center",row.cost_center);//成本中心
                  aux.put("budget_number",row.budget_number);//预算中心
                  aux.put("pi_number",row.pi_number)//合同号
                 $.queryService.insert("tm_srm_packing", aux);
                //查询装箱资料明细数
                var data =$.queryService.select("tm_pack_information_line").eq("pack_information_id", aux.id).findAll();
                $.queryService.batchInsert("tm_srm_packing_line", data); //插入明细
                 //==更新原表====
                 $.queryService.createUpdate("tm_pack_information").set("sale_notices_id", row.id).set("is_already", "已绑定")
                       .eq("id", aux.id).update();
                //求和
                totleWeight += aux.total_weight;
                totleVolume += aux.volume_per_pallet;
                totlePlastic += aux.plastic_packaging_material;
              });
               //===更新重量体积====
               var upMap = common.hashMap();
               upMap.put("totle_weight",totleWeight);//总重量
               upMap.put("total_volume",totleVolume);//总体积
               upMap.put("totle_plastic_packaging",totlePlastic);//总塑料包材含量
               $.queryService.createUpdate("tm_srm_shipping_advice").set(upMap).eq("id", insertMap.header.id).update()
            }
       }
}



/**
* 添加装箱资料
* 描述: 1、srm国际、国内支架添加装箱资料到发货通知单
* @param $
* @auth hss 20241120
*/
actions.add_packing_to_advice = function ($, namespace, request, response) {
    logger.info("=============================添加装箱资料========================")
    var queryService = $.getQueryService();
    var mian = request.body.aux.mian;
    logger.info("=mmian的值========================"+common.toJson(mian))
    var totleVolume=0,totleWeight=0;totlePlastic=0;
    var actionData = request.body;
    logger.info("=actionData========================"+common.toJson(actionData))
    //查询客户信息进行写入明细
       var customerDate =$.queryService.select("md_customer_query").eq("name", mian.customer_name).findAll();
        //查找装箱资料的数据，进行匹配添加
         actionData.executeSelectedRows(function(row){
             // 只要相同订单类型、未绑定的装箱资料表都允许添加 hss 20250311

             if(mian.order_type==row.order_type){
                logger.info("111====="+mian.project_code+"==="+row.project_code)
                row.put("sale_notices_id",mian.id);
                row.put("business_type",mian.business_type);
                row.put("customer_id",customerDate.size()>0?customerDate.get(0).id:"");//客户
                row.put("customer_name",mian.customer_name);//客户名称
                row.put("sales_route",mian.sales_route);//销售路径
                row.put("new_ac_set",mian.new_ac_set);//账套
                row.put("dest_location_id",mian.dest_id);//目的地
                row.put("dest_location_name",mian.dest_name);
                row.put("dest_location_description",mian.dest_detail);
                row.put("cost_center",mian.cost_center);//成本中心
                row.put("budget_number",mian.budget_number);//预算中心
                row.put("pi_number",mian.pi_number)//合同号

                 $.queryService.insert("tm_srm_packing", row); //插入头表
                //查询装箱资料明细数
               var data =$.queryService.select("tm_pack_information_line").eq("pack_information_id", row.id).findAll();
                $.queryService.batchInsert("tm_srm_packing_line", data); //插入明细

                 //==更新原表====
                 $.queryService.createUpdate("tm_pack_information").set("sale_notices_id", mian.id).set("is_already", "已绑定")
                       .eq("id", row.id).update();
                //求和
                totleWeight += row.total_weight;
                totleVolume += row.volume_per_pallet;
                totlePlastic += row.plastic_packaging_material;
              }else{
                 throw $.getProject().getMessageSourceAccessor().getMessage("response.add_packing_to_advice.difference")
              };
         });
            //===更新重量体积====
            var upMap = common.hashMap();
            upMap.put("totle_weight",mian.totle_weight+totleWeight);//总重量
            upMap.put("total_volume",mian.total_volume+totleVolume);//总体积
            upMap.put("totle_plastic_packaging",mian.totle_plastic_packaging+totlePlastic);//总塑料包材含量
         $.queryService.createUpdate("tm_srm_shipping_advice").set(upMap).eq("id", mian.id).update()
     //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}


/**
* 回退装箱资料
* 描述: 1、srm国际、国内支架取消回退装箱资料
* @param $
* @auth hss 20241120
*/
actions.back_advice_to_packing = function ($, namespace, request, response) {
    logger.info("===================回退装箱资料========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var zxList = request.body.aux.rows;
    var result =common.hashMap();
    logger.info("11========="+zxList.size())
     if(zxList.size()==0){
         throw $.getProject().getMessageSourceAccessor().getMessage("response.back_advice_to_packing.size");
      }
    //===循环处理提交记录====
    zxList.forEach(function(row){
        logger.info("row========="+common.toJson(row))
          //查看是否生成车次信息
             if(row.srm_shipment_id !=null && row.srm_shipment_id!=""){
                var args= [row.st__shipment_no];
                throw $.getProject().getMessageSourceAccessor().getMessage("response.back_advice_to_packing.repeat", args, "默认内容");
             }

            //===根据发货通知id分组求和====
            var  saleNoticesId = row.sale_notices_id;
            if (!result[saleNoticesId]) {
                result[saleNoticesId] = {totalVolume: 0, totalWeight: 0, totlePlastic:0,
                                      wt: 0, vo: 0, pp: 0};
            }
            // 累加体积和重量、塑料包材含量
            result[saleNoticesId].totalVolume += row.volume_per_pallet;
            result[saleNoticesId].totalWeight += row.total_weight;
            result[saleNoticesId].totlePlastic += row.plastic_packaging_material;
            result[saleNoticesId].wt = row.sa__totle_weight;
            result[saleNoticesId].vo = row.sa__total_volume;
            result[saleNoticesId].pp = row.sa__totle_plastic_packaging;

           //如果没有生成车次，直接回退; 1、先删除tm_srm_packing_line;
           $.queryService.delete('tm_srm_packing_line').eq("pack_information_id", row.id).execute();
           //2、更新tm_pack_information表
           $.queryService.createUpdate("tm_pack_information").set("sale_notices_id", null).set("is_already", "未绑定")
                     .eq("id", row.id).update();
           //3、在删除tm_srm_packing;
           $.queryService.delete('tm_srm_packing').eq("id", row.id).execute();
    });
    //根据车次信息分组之后,生成srm车次
    for (var key in result) {
        var upMap = common.hashMap();
        var twt =result[key].wt-result[key].totalWeight;
        var vol =result[key].vo-result[key].totalVolume;
        var tpc =result[key].pp-result[key].totlePlastic;
            upMap.put("totle_weight",twt<0?0:twt);//总重量
            upMap.put("total_volume",vol<0?0:vol);//总体积
            upMap.put("totle_plastic_packaging",tpc<0?0:tpc);//总塑料包材含量
     $.queryService.createUpdate("tm_srm_shipping_advice").set(upMap).eq("id", key).update()
    }
    //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}



/**
* 生成车次信息
* 描述: 1、srm国际、国内支架装箱资料生成车次
* @param $
* @auth hss 20241120
*/
actions.create_srm_shipment = function ($, namespace, request, response) {
    logger.info("===================生成车次信息========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var aux = actionData.aux;//获取弹出框数据
    var boxNo = aux.box_no;
    var rows = actionData.selectedRows;
    var stMap = common.hashMap();
    var volume=0,weight=0,totleMaterial=0;

     //===循环处理提交记录====
     rows.forEach(function(row){
        if(row.srm_shipment_id!=null && row.srm_shipment_id!=""){
          var args= [row.pallet_number];
          throw $.getProject().getMessageSourceAccessor().getMessage("response.create_srm_shipment.create", args, "默认内容");
        }
         var count1 = $.queryService.select("tm_srm_packing_line").eq("pack_information_id", row.id)
             .isNull("packing_specification").count();
         if(count1>0){
             throw row.pallet_number+"存在规格为空的明细,请检查"
         }
         var totalWeight=row.total_weight==null?0:row.total_weight;
        var totalVolume=row.volume_per_pallet==null?0:row.volume_per_pallet;
        var totalMaterial=row.plastic_packaging_material==null?0:row.plastic_packaging_material;
        weight += totalWeight;
        volume += totalVolume;
        totleMaterial += totalMaterial;
     });
     var Mid,shipmentNo;
      //判断是否存在该车次信息:箱号唯一;20250117
     /* var data =$.queryService.select("tm_srm_shipment").eq("box_code", palletNumberNo).eq("order_type",rows.get(0).order_type).findAll();
      if(data.size()>1){
          var args =[boxNo];
          throw $.getProject().getMessageSourceAccessor().getMessage("response.srm_import_stowage_zc.only", args, "默认内容");
      }
       //判断该虚拟箱号是否已经发放
       if(data.size()>0 && data.get(0).grant_status=="已发放"){
        var args =[palletNumberNo];
        throw $.getProject().getMessageSourceAccessor().getMessage("response.create_srm_shipment.grant", args, "默认内容");
      }
      if(data.size()>0){
            stMap.put("total_weight",data.get(0).total_weight+weight);
            stMap.put("volume_per_pallet",data.get(0).volume_per_pallet+volume);
            stMap.put("plastic_packaging_material",data.get(0).plastic_packaging_material+totleMaterial);
       $.queryService.createUpdate("tm_srm_shipment").set(stMap).eq("id", data.get(0).id).update();
           Mid=data.get(0).id;//主键id
          shipmentNo= data.get(0).shipment_no;
      }else{*/
        stMap.put("sale_notices_id",rows.get(0).sale_notices_id);
        stMap.put("business_type",rows.get(0).business_type);
        stMap.put("order_type",rows.get(0).order_type);
        stMap.put("project_code",rows.get(0).project_code);
        stMap.put("project_name",rows.get(0).project_name);
        stMap.put("batch_no",rows.get(0).batch_no);
        stMap.put("supplier",rows.get(0).supplier);
        stMap.put("source_location_id",rows.get(0).source_location_id);
        stMap.put("source_location_name",rows.get(0).source_location_name);
        stMap.put("source_destination",rows.get(0).source_destination);
        stMap.put("total_weight",weight);
        stMap.put("volume_per_pallet",volume);
        stMap.put("plastic_packaging_material",totleMaterial);
        stMap.put("data_source","manual");
        stMap.put("box_code",boxNo);//虚拟箱号
        stMap.put("packing_list_no",rows.get(0).packing_list_no);//装箱单号
        stMap.put("equipment_id",common.isNullOrEmptyNew(aux.equipment_id)==true?rows.get(0).equipment_id:aux.equipment_id);//车型箱型ID
        stMap.put("equipment",common.isNullOrEmptyNew(aux.equipment)==true?rows.get(0).equipment:aux.equipment);//
    var shipments=$.queryService.select("tm_srm_shipment").eq("box_code",boxNo).eq("sale_notices_id",rows.get(0).sale_notices_id).findAll()
    if(shipments.size()>0){
        throw '虚拟箱号['+boxNo+']的车次已存在,不能重复生成'
    }
    $.queryService.insert("tm_srm_shipment", stMap); //插入车次信息表
      Mid=stMap.id;//主键id
     shipmentNo=stMap.shipment_no
   //}
    //更新关联关系
    rows.forEach(function(row){
          var smap=common.hashMap();
            smap.put("srm_shipment_id",Mid);
            smap.put("srm_shipment_no",shipmentNo);
            smap.put("loading_date",common.now());
            if(aux.equipment_id!=null && aux.equipment_id!=""){
                smap.put("equipment",aux.equipment);
                smap.put("equipment_id",aux.equipment_id);
            }

        $.queryService.createUpdate("tm_srm_packing").set(smap).eq("id", row.id).update();
    });
    //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}

/**
* 添加车次信息
* 描述: 1、srm国际、国内支架装箱资料添加车次信息
* @param $
* @auth hss 20241205
*/
actions.srm_shipment_add = function ($, namespace, request, response) {
    logger.info("===================添加车次信息========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var shipment = request.body.aux.shipment;//车次信息
    var palletList = request.body.aux.pallet;//托盘
    logger.info(common.toJson(shipment));
    logger.info(common.toJson(palletList));
    if(palletList.size()<=0){
        throw '未勾选装箱资料数据,不能操作'
    }
    var volume=0,weight=0,totleMaterial=0;
    var shipping_advice_id_list=common.arrayList()
    //===明细循环处理提交记录====
    palletList.forEach(function(row){
        //判断是否已经配载
        if(row.srm_shipment_id!=null && row.srm_shipment_id!=""){
        var args= [row.pallet_number];
           throw $.getProject().getMessageSourceAccessor().getMessage("response.create_srm_shipment.create", args, "默认内容");
        }
        var count1 = $.queryService.select("tm_srm_packing_line").eq("pack_information_id", row.id)
            .isNull("packing_specification").count();
        if(count1>0){
            throw row.pallet_number+"存在规格为空的明细,请检查"
        }
        //查询是否是一个批次和项目
        if(shipment.project_code !=row.project_code  || shipment.batch_no!=row.batch_no){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.srm_shipment_add.difference")
        }
        var totalWeight=row.total_weight==null?0:row.total_weight;
        var totalVolume=row.volume_per_pallet==null?0:row.volume_per_pallet;
        var totalMaterial=row.plastic_packaging_material==null?0:row.plastic_packaging_material;
        weight += totalWeight;
        volume += totalVolume;
        totleMaterial += totalMaterial;
       //更新关联关系
        $.queryService.createUpdate("tm_srm_packing").set("srm_shipment_id", shipment.id)
                                                     .set("srm_shipment_no",shipment.shipment_no)
                                                     .set("wms_shipping_mark","0")
                                                     .eq("id", row.id).update();
        shipping_advice_id_list.add(row.sale_notices_id)
    });
    if(shipping_advice_id_list.size()>0){
        var shipping_list= $.queryService.select("tm_srm_shipping_advice_query").in("id",shipping_advice_id_list).findAll()
        var line_datas=$.queryService.select("tm_srm_packing_query").in("sale_notices_id",shipping_advice_id_list).eq("srm_shipment_no",shipment.shipment_no).findAll()
        common.shipping_mark_send_to_wms_common($,shipping_list,line_datas)
    }
     var stMap = common.hashMap()
        stMap.put("total_weight",shipment.total_weight+weight);
        stMap.put("volume_per_pallet",shipment.volume_per_pallet+volume);
        stMap.put("plastic_packaging_material",shipment.plastic_packaging_material+totleMaterial);
    //更新车次信息
    $.queryService.createUpdate("tm_srm_shipment").set(stMap).eq("id", shipment.id).update();
   //返回信息
   response.code = "none";
   response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}


/**
* 取消车次信息
* 描述: 1、srm国际、国内支架装箱资料取消车次信息
* @param $
* @auth hss 20241121
*/
actions.cancel_srm_shipment = function ($, namespace, request, response) {
    logger.info("===================取消车次信息========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    logger.info("rows.size==="+rows.size())
   //根据车次号，把托盘信息进行分组；
    var grouped = {};
    var shipping_advice_id_list=common.arrayList()
    var srm_packing_id_list=common.arrayList()
    rows.forEach(function(item) {
        //查询调拨是否已经生成
       var shippList =$.queryService.select("tm_srm_packing").eq("pallet_number", item.pallet_number)
                          .like("business_type","调拨业务").count();
        //判断该托盘是否已经生成调拨
        if(shippList>0){
            var args =[item.pallet_number];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.cancel_srm_shipment.db", args, "默认内容");
        }
         //查询调拨是否已经生成自寄
       var zjList =$.queryService.select("tm_srm_packing").eq("pallet_number", item.pallet_number)
                                                                  .eq("delivery_mode","自寄").count();
        if(zjList>0){
            var args =[item.pallet_number];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.cancel_srm_shipment.zj", args, "默认内容");
        }
        var shipmentNo = item.srm_shipment_no;
        if (!grouped[shipmentNo]) {
            grouped[shipmentNo] = {
                shipment_no: item.srm_shipment_no,
                weight: 0, volume: 0, totleMaterial: 0,
                data: []
            };
        }
        grouped[shipmentNo].weight += item.total_weight;
        grouped[shipmentNo].volume += item.volume_per_pallet;
        grouped[shipmentNo].totleMaterial += item.plastic_packaging_material;
        grouped[shipmentNo].data.push(item);
        if(item.wms_shipping_mark=='1'){
            shipping_advice_id_list.add(item.sale_notices_id)
            srm_packing_id_list.add(item.id)
        }
    });
    if(shipping_advice_id_list.size()>0){
        var shipping_list= $.queryService.select("tm_srm_shipping_advice_query").in("id",shipping_advice_id_list).findAll()
        $.queryService.createUpdate("tm_srm_packing").in("id",srm_packing_id_list).set("wms_shipping_mark","2").update();
        common.shipping_mark_send_to_wms_common($,shipping_list)
    }
    logger.info("grouped==="+common.toJson(grouped))

   //=====打印每个分组的row====
    for (var key in grouped) {
        var syncIdentifier;
        var stNo = grouped[key];//车次信息
        var dataList = stNo.data;
        logger.info("==dataList==="+dataList.length);
        logger.info("==key==="+key);
        //1、查询装箱资料是否全部取消完成
        var dataCount =$.queryService.select("tm_srm_packing").eq("srm_shipment_no", key)
                                          .findAll("total_weight","volume_per_pallet","plastic_packaging_material");
        if(dataCount.size()==dataList.length){
            //当勾选的数据等于查询数据相等，删除已经生成的车次
            $.queryService.delete('tm_srm_shipment').eq("shipment_no", key).execute();
            syncIdentifier="D";
        }else{
           syncIdentifier="DD";
          var shipDate =$.queryService.select("tm_srm_shipment").eq("shipment_no", key).find();
          if(shipDate!=null){
            var map = common.hashMap();
                map.put("total_weight",shipDate.total_weight - stNo.weight);
                map.put("volume_per_pallet",shipDate.volume_per_pallet - stNo.volume);
                map.put("plastic_packaging_material",shipDate.plastic_packaging_material - stNo.totleMaterial);
            $.queryService.createUpdate("tm_srm_shipment").set(map).eq("id", shipDate.id).update();
          }
       }
       //===托盘数组===
        dataList.forEach(function(row){
            //判断是否存在车次号
            if(row.srm_shipment_id ==null || row.srm_shipment_id==""){
                var args= [row.pallet_number];
                throw $.getProject().getMessageSourceAccessor().getMessage("response.cancel_srm_shipment.empty", args, "默认内容");
             }
             if(row.grant_status=="已发放"){
                var args= [row.pallet_number];
                throw $.getProject().getMessageSourceAccessor().getMessage("response.cancel_srm_shipment.repeat", args, "默认内容");
             }
         //2、解除车次和装箱表的关系
          $.queryService.createUpdate("tm_srm_packing").set("srm_shipment_id", null).set("srm_shipment_no",null).eq("id", row.id).update();
        });
      //必须最后调用wms接口信息;删除明细====
      /*var result =  common.preplan_shipment_to_wms ($,  dataList, syncIdentifier);
        if(result.code!=200){
            throw result.msg;
        }*/
    }

    //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}


/**
* 预配载车次信息发送WMS
* 描述: 1、生成车次信息之后,手动发送车次预配载信息给WMS
* @param $
* @auth hss 20241230
*/
actions.pre_loaded_to_wms = function ($, namespace, request, response) {
    logger.info("===================预配载车次信息发送WMS========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    //循环获取数据
    rows.forEach(function(row){
       //查询托盘信息,发送WMS
       var data =$.queryService.select("tm_srm_packing").eq("srm_shipment_id", row.id).eq("business_type",row.business_type).findAll();
       //====调用wms接口信息;新增====
       var result =  common.preplan_shipment_to_wms ($,  data, "I");
       if(result.code!=200){
          throw result.msg;
       }
    });
     //返回信息
     response.code = "none";
     response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}



/**
* 导出托数据
* 描述: 1、srm国际、国内支架导出托数据
* @param $
* @auth hss 20241120
*/
reports.srm_export_pallet = function ($, actionData) {
	logger.info("===========导出托数据=========");
    var rows = actionData.selectedRows;//获取勾选数据
    var list = common.arrayList();
     //循环获取数据
     rows.forEach(function(row){
        //根据发货通知单信息，查询托盘信息
         var data =$.queryService.select("tm_srm_packing_query").eq("sale_notices_id", row.id).findAll();
         data.forEach(function(row){
            row.put("srm_shipment_no",row.st__shipment_no)
            row.put("srm_box_no",row.st__box_code)
         })
         list.addAll(data);
     });
     if (list.size() == 0) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.srm_export.reports");
    }
	 // ReportData 结构：
    // 参数1:报表名称
    // 参数2:主数据源
    // 参数3:报表参数 Map
    return new ReportData("srm_export_pallet", "SRM发货通知托盘信息", list, null);
}

/**
* 导出物料
* 描述: 1、srm国际、国内支架导出物料
* @param $
* @auth hss 20241121
*/
reports.srm_export_goods = function ($, actionData) {
	logger.info("===========导出物料=========");
    var rows = actionData.selectedRows;//获取勾选数据
    var list = common.arrayList();
     //循环获取数据
     rows.forEach(function(row){
        //根据发货通知单信息，查询托盘信息
         var data =$.queryService.select("tm_srm_packing_line_with_head").eq("pack__sale_notices_id", row.id).findAll();
         data.forEach(function(aux){
            var goodMap = common.hashMap();
                goodMap.put("shipping_advice_no",row.shipping_advice_no);//发货单号
                goodMap.put("project_code",row.project_code);//项目代码
                goodMap.put("batch_no",row.batch_no);//批次
                goodMap.put("item",aux.product_name);//物料
                goodMap.put("fob_date",null);
                goodMap.put("cif_date",null);
                list.add(goodMap);
         });
     });
     if (list.size() == 0) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.srm_export.reports");
    }
	 // ReportData 结构：
    // 参数1:报表名称
    // 参数2:主数据源
    // 参数3:报表参数 Map
    return new ReportData("srm_export_goods", "SRM发货通知物料信息", list, null);
}


/**
* 导出虚拟车号
* 描述: 1、srm国际、国内支架导出虚拟车号
* @param $
* @auth hss 20241121
*/
reports.srm_export_shipment = function ($, actionData) {
	logger.info("===========导出虚拟车号=========");
    var rows = actionData.selectedRows;//获取勾选数据
    var list = common.arrayList();
     //循环获取数据
     rows.forEach(function(row){
        //根据发货通知单信息，查询托盘信息
         var data =$.queryService.select("tm_srm_shipment").eq("sale_notices_id", row.id).findAll();
         list.addAll(data);
     });
     if (list.size() == 0) {
         throw $.getProject().getMessageSourceAccessor().getMessage("response.srm_export.reports");
     }
	 // ReportData 结构：
    // 参数1:报表名称
    // 参数2:主数据源
    // 参数3:报表参数 Map
    return new ReportData("srm_export_shipment", "SRM发货通知车箱信息", list, null);
}


/**
* srm导入配载
* 描述: 1、srm国际、国内支架装箱资料,导入托盘,配载生成车次信息。箱号和车号一对一
* @param $
* @auth hss 20241122
*/
actions.srm_import_stowage_zc = function ($, namespace, request, response) {
    logger.info("===================开始执行》srm导入配载========================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
    common.srm_import_stowage_zc_common($, rows);
    //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}


/**
* 查看物料明细
* 描述: 点击托盘查看，查看托盘对应的物料明细数据
* @param $
* @auth hss 20241025
*/
actions.pallet_line_view_detailed = function($, namespace, request, response) {
    logger.info("===================开始执行》查看物料明细数据========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var aux = actionData.aux;//获取弹出框数据
    var ids = aux.ids;
    var list = common.arrayList(); //list存放dataset数据集
    //查询托盘明细
    var data =$.queryService.select("tm_srm_packing_line").eq("pack_information_id", ids).findAll();
    logger.info(data.size())
    list.addAll(data)
    //查询参数返回给费用明细页面
	response.code = "dataset";
	response.data = {
		name: "packingDetail",
		value: {
			"rows": list
		}
	};
 }


 /**
* 托盘明细
* 描述: 点击车次查看，查看托盘明细数据
* @param $
* @auth hss 20241025
*/
actions.shipment_pallet_detailed = function($, namespace, request, response) {
    logger.info("===================开始执行》查看托盘明细数据========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var aux = actionData.aux;//获取弹出框数据
    var ids = aux.ids;
    var business_type= aux.business_type;//业务类型
    var order_type= aux.order_type;
    var list = common.arrayList(); //list存放dataset数据集
    logger.info("ids==="+ids)
    //查询托盘明细
    var data =$.queryService.select("tm_srm_packing").eq("srm_shipment_id", ids).eq("business_type",business_type).eq("order_type",order_type).findAll();
    list.addAll(data)
    //查询参数返回给托盘明细页面
	response.code = "dataset";
	response.data = {
		name: "palletDetail",
		value: {
			"rows": list
		}
	};
 }


/**
* 生成调拨单
* 描述: 国际支架调拨把发货通知的头和明细都复制到国内发货通知页面，业务类型改成调拨业务，订单类型改为国内支架;
        多个发货通知单生成一个调拨单，发货通知单单头随机取一个，数量、体积等；
        销售业务：销售单提货地址=填写的调拨的地址；原始地址=原提货地址
        调拨业务：提货地址=销售原提货地址，收货地址=填写的收货地址
* @param $
* @auth hss 20241202
*/
actions.create_transfer_order_out = function($, namespace, request, response) {
    logger.info("===================生成调拨单========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var aux = actionData.aux;//获取弹出框数据
    var packList = aux.packList;//托盘信息
    var rows = aux.srmList;//发货通知单
    logger.info("rows1为=============="+common.toJson(rows))
    logger.info("aux为=============="+common.toJson(aux))
    //判断是否收货地址和目的地是否为空
     if(common.isNullOrEmptyNew(aux.initial_supplier_id) || common.isNullOrEmptyNew(aux.initial_supplier_code) || common.isNullOrEmptyNew(aux.initial_supplier_id)){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.create_transfer_order_out.initial_supplier");
     }
     if(common.isNullOrEmptyNew(aux.initial_address_id) || common.isNullOrEmptyNew(aux.initial_address_name)){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.create_transfer_order_out.initial_address");
     }
    var supplier_count=$.queryService.select("md_supplier_query").eq("name",aux.initial_supplier).findAll("id","code")
    if(supplier_count.size()<=0){
        throw '填写的收货供应商'+aux.initial_supplier+"不存在,请检查"
    }else{
        aux.initial_supplier_id=supplier_count[0].id
        aux.initial_supplier_code=supplier_count[0].code
    }
    var initial_address_name_count=$.queryService.select("md_location_all").eq("name",aux.initial_address_name).findAll("id","description")
    if(initial_address_name_count.size()<=0){
        throw '填写的收货地址'+aux.initial_address_name+"不存在,请检查"
    }else{
        aux.initial_address_id=initial_address_name_count[0].id
        aux.description=initial_address_name_count[0].description
    }
    //===循环处理提交记录====
    var head = rows.get(0);
     var head_id=head.id
    var adMap = common.hashMap();//头
    //生成发货通知表、托盘明细表、物料明细表
   if(head.order_type =="国际支架") {
      head.put("order_type","国内支架");//国际变成国内
      head.put("business_type","国际调拨业务");//业务变成调拨
   }else{
      head.put("business_type","国内调拨业务");//业务变成调拨
   }
     head.put("shipping_method","1");//运输方式默认为陆运
    //一个正常业务单子可以生成多个调拨单，即调拨单号不能重复。加上-1、-2区分
    var shippingNo= head.shipping_advice_no;
    var markList=$.queryService.select("tm_srm_shipping_advice").llike("shipping_advice_no", shippingNo+"-").orderBy("shipping_advice_no", "DESC").findAll("shipping_advice_no");
    if (markList.length > 0) {
        var markDate = markList[0].shipping_advice_no.toString().split('-');
        var markIndex = parseInt(markDate[markDate.length-1]) + 1;
            rateMarkId = shippingNo+'-' + common.PrefixInteger(markIndex,2);
         head.put("shipping_advice_no", rateMarkId);
      }else {
        head.put("shipping_advice_no", shippingNo+"-01");
      }
     //更新目的地
     head.put("dest_id",aux.initial_address_id);//收货地址，填写的收货地址
     head.put("dest_name",aux.initial_address_name);
     head.put("dest_detail",aux.description);
    adMap.putAll(head);
    adMap.put("ori_shipping_advice_id",head_id);
    adMap.put("id",null);
    adMap.put("delivery_mode","调拨");
    //1、插入头数据
   $.queryService.insert("tm_srm_shipping_advice", adMap);

   var listAll = common.arrayList();
   //判断是否勾选托盘
   logger.info("00=============="+packList.size())
    logger.info("rows为=============="+common.toJson(rows))
    if(packList.size() ==0){
            rows.forEach(function(row){
                var saleNoticesId = row.id;
                //2、根据头表信息,匹配srm装箱资料表(即托盘数据)的信息。并插入
            var palletLits = $.queryService.select("tm_srm_packing_query").eq("sale_notices_id", saleNoticesId).findAll();
                listAll.addAll(palletLits)
            });
        }else{
            listAll.addAll(packList)
        }
     //车次信息
     var srmShipment =common.arrayList();
     var srmStSet = new java.util.HashSet();
     //写入调拨明细
    logger.info("全部明细为=============="+common.toJson(listAll))

    listAll.forEach(function(pat){
         //判断是否已经发放
        if(pat.grant_status=="已发放"){
            var args =[pat.pallet_number];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.create_transfer_order_out.grant", args, "默认内容");
        }
         //未生成车次不允许调拨
         if(pat.st__box_code==null || pat.st__box_code==""){
            var args =[pat.pallet_number];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.create_transfer_order_out.nodb", args, "默认内容");
         }
        if(pat.wms_shipping_mark=='1'){
            throw pat.pallet_number+'已同步唛头,请先取消再执行此操作'
        }
        var packId = pat.id;
          //查询调拨是否已经生成
       var shippList =$.queryService.select("tm_srm_packing").eq("pallet_number", pat.pallet_number).findAll("business_type")
       var shipping_count=0
        if(shippList.size()>0){
           shippList.forEach(function (item){
               if(item.business_type.indexOf("调拨业务")>=0 || item.business_type.indexOf("自寄业务")>=0){
                   shipping_count++
               }
           })
       }
        if(shipping_count>0){
            var args =[pat.pallet_number];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.create_transfer_order_out.repeat", args, "默认内容");
        }
        //3、同时更新原托盘地址
         var addMap =common.hashMap();
         addMap.put("initial_address_id",pat.source_location_id);//原始提货地址--方便查看
         addMap.put("initial_address_name",pat.source_location_name);
         addMap.put("initial_address_destination",pat.source_destination);
         addMap.put("source_location_id",aux.initial_address_id);//调拨地址
         addMap.put("source_location_name",aux.initial_address_name);
         addMap.put("source_destination",aux.description);
         addMap.put("supplier",aux.initial_supplier);//调拨供应商
         addMap.put("supplier_id",aux.initial_supplier_id);
         addMap.put("supplier_code",aux.initial_supplier_code);
         addMap.put("initial_supplier",pat.supplier);//原始供应商
         addMap.put("initial_supplier_id",pat.supplier_id);
         addMap.put("initial_supplier_code",pat.supplier_code);
      $.queryService.createUpdate("tm_srm_packing").set(addMap).eq("id", packId).update();
      //4、插入对应托盘料号====
         var linList = common.arrayList();//明细
         var srmMap = common.hashMap();//头
            pat.put("order_type","国内支架");//国际变成国内
            pat.put("business_type",head.business_type);//业务变成调拨
            pat.put("delivery_mode","调拨");
            pat.put("sale_notices_id",adMap.id);
            pat.put("dest_location_id",aux.initial_address_id);//收货地址，填写的收货地址
            pat.put("dest_location_name",aux.initial_address_name);
            pat.put("dest_location_description",aux.description);
            pat.put("dest_supplier_id",aux.initial_supplier_id);//收货供应商
            pat.put("dest_supplier_code",aux.initial_supplier_code);
            pat.put("dest_supplier",aux.initial_supplier);
            pat.put("id",null);
            pat.put("equipment",null);//车型箱型置为空
            pat.put("equipment_id",null);
          srmMap.putAll(pat);
        $.queryService.insert("tm_srm_packing", srmMap);
        logger.info("srmMap.id=============="+srmMap.id)
        //查询装箱资料料号明细，并插入
        var linesList =$.queryService.select("tm_srm_packing_line").eq("pack_information_id", packId).findAll();
        linesList.forEach(function(line){
          var mapLine = common.hashMap();
            line.put("pack_information_id",srmMap.id);
            line.put("id",null);
            mapLine.putAll(line);
            linList.add(mapLine);
         });
        $.queryService.batchInsert("tm_srm_packing_line", linList);
       //获取车次信息
       srmStSet.add(pat.srm_shipment_no)

    });
    srmStSet.forEach(function(setr){
        srmShipment.add(setr)
      })
    //批量同时修预配载车辆信息
    var stMap = common.hashMap();
    stMap.put("source_location_id",aux.initial_address_id);//调拨地址
    stMap.put("source_location_name",aux.initial_address_name);
    stMap.put("source_destination",aux.description);
    stMap.put("supplier",aux.initial_supplier);//调拨供应商
    stMap.put("supplier_id",aux.initial_supplier_id);
    $.queryService.createUpdate("tm_srm_shipment").in("shipment_no", srmShipment).set(stMap).update()
    //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}


/**
* 删除
* 描述: 删除调拨通知单，根据勾选的调拨通知单或者托盘进行删除
* @param $
* @auth hss 20241202
*/
actions.srm_advice_delete = function($, namespace, request, response) {
    logger.info("===================删除发货通知单========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    //var rows = actionData.selectedRows;
    var aux = actionData.aux;//获取弹出框数据
    var packList = aux.packList;//托盘信息
    var rows = aux.srmList;//发货通知单
    var listAll = common.arrayList();
    var zj_list = common.arrayList();
    //判断是否勾选托盘，如果没有按照发货通知删除
   if(packList.size()==0){
      rows.forEach(function(row){
       //查询托盘，如托盘已经发放或者生成车次，则需要先取消发放或取消生成车次
       var palletLits = $.queryService.select("tm_srm_packing").eq("sale_notices_id", row.id).findAll();
       listAll.addAll(palletLits)
      });
   }else{
       listAll.addAll(packList)
   }
   logger.info("listAll==========="+listAll.size())
   if(listAll.size()==0 && rows.size()>0){
        rows.forEach(function(shp){
            if(shp.business_type.indexOf('自寄业务')>=0){
                shp.push_wms='D'
                var delete_list=common.arrayList()
                delete_list.add(shp)
                //调用删除
                common.zj_sp_send_to_wms_common($,delete_list)
            }
            //3、删除发货通知明细
            $.queryService.delete('tm_srm_shipping_advice_line').eq("shipping_advice_id", shp.id).execute();
            //4、删除发货通知
            $.queryService.delete('tm_srm_shipping_advice').eq("id", shp.id).execute();
        })

   }else{
       //根据托盘进行删除
    listAll.forEach(function(pat){
        var args =[pat.pallet_number];
        if(pat.grant_status=="已发放"){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.srm_advice_delete.grant", args, "默认内容");
        }
        var wms_shipping_mark_count=$.queryService.select("tm_srm_packing").eq("pallet_number",pat.pallet_number).eq("wms_shipping_mark","1").count()
        if(wms_shipping_mark_count>0){
            throw pat.pallet_number+'已同步唛头,请先取消再执行此操作'
        }
        //判断调拨和车次信息
         if(pat.business_type.indexOf("调拨业务")<0 && pat.delivery_mode!="自寄"){
             if(pat.srm_shipment_id!=null && pat.srm_shipment_id!=""){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.srm_advice_delete.shipment", args, "默认内容");
            }
           //更新接口字段：是否生成发货通知为空
           $.queryService.createUpdate("tm_pack_information").set("is_already", null).eq("pallet_number", pat.pallet_number).update();
        }else{
             //如果等于调拨，则还原地址
             var addMap =common.hashMap();
             addMap.put("source_location_id",pat.source_location_id);//提货地址
             addMap.put("source_destination",pat.source_destination);
             addMap.put("source_location_name",pat.source_location_name);
             addMap.put("supplier_id",pat.supplier_id);//供应商
             addMap.put("supplier",pat.supplier);
             //更新预配运单信息
             if(!common.isNullOrEmpty(pat.srm_shipment_id)){
                 $.queryService.createUpdate("tm_srm_shipment").set(addMap).eq("id", pat.srm_shipment_id).update();
             }
             addMap.put("supplier_code",pat.supplier_code);
             addMap.put("initial_address_id",null);//原始提货地址
             addMap.put("initial_address_destination",null);//原始地址代码
             addMap.put("initial_address_name",null);//原始地址名称
             addMap.put("initial_supplier",null);//原始供应商
             addMap.put("initial_supplier_code",null);//原始供应商代码
             addMap.put("initial_supplier_id",null);//原始供应商ID

            if(pat.business_type.indexOf("调拨业务")>=0 || pat.business_type.indexOf('自寄业务')>=0){
                $.queryService.createUpdate("tm_srm_packing").set(addMap).eq("pallet_number", pat.pallet_number).ne("business_type",pat.business_type).update();
            }
           /* if(pat.delivery_mode=="自寄"){
                $.queryService.createUpdate("tm_srm_packing").set(addMap).eq("pallet_number", pat.pallet_number).eq("business_type",pat.business_type).isNull("delivery_mode").update();
            }*/

        }
         //自寄的托盘删除一条则全部删除
        if(pat.business_type.indexOf('自寄业务')>=0){
            zj_list.add(pat)
        }else{
            //1、删除托盘明细
            $.queryService.delete('tm_srm_packing_line').eq("pack_information_id", pat.id).execute();
            //2、删除托盘信息
            $.queryService.delete('tm_srm_packing').eq("id", pat.id).execute();
            //删除托盘解除绑定信息
            if(pat.business_type.indexOf("调拨业务")<0){
                $.queryService.createUpdate("tm_pack_information").set("sale_notices_id", null).set("is_already", "未绑定")
                    .eq("order_no", pat.order_no).update();
            }
            var shipAdvice =$.queryService.select("tm_srm_packing").eq("sale_notices_id", pat.sale_notices_id).findAll();
            if(shipAdvice.size()==0 && pat.sale_notices_id!=""){
                //3、删除发货通知明细
                $.queryService.delete('tm_srm_shipping_advice_line').eq("shipping_advice_id", pat.sale_notices_id).execute();
                //4、删除发货通知
                $.queryService.delete('tm_srm_shipping_advice').eq("id", pat.sale_notices_id).execute();
            }
        }
    })
    if(zj_list.size()>0){
        //自寄业务的托盘全部删除,勾选部分也删除
        var sale_notices_id_list=common.arrayList()
        zj_list.forEach(function (item){
            sale_notices_id_list.add(item.sale_notices_id)
        })
        //重新查询一遍托盘和发货通知
        var tm_srm_packing_list=$.queryService.select("tm_srm_packing").in("sale_notices_id", sale_notices_id_list).findAll()
        var srm_pack_id_list=common.arrayList()
        tm_srm_packing_list.forEach(function (srm){
            srm_pack_id_list.add(srm.id)
            //如果等于调拨，则还原地址
            var addMap =common.hashMap();
            addMap.put("source_location_id",srm.source_location_id);//提货地址
            addMap.put("source_destination",srm.source_destination);
            addMap.put("source_location_name",srm.source_location_name);
            addMap.put("supplier_id",srm.supplier_id);//供应商
            addMap.put("supplier",srm.supplier);
            //更新预配运单信息
            if(!common.isNullOrEmpty(srm.srm_shipment_id)){
                $.queryService.createUpdate("tm_srm_shipment").set(addMap).eq("id", srm.srm_shipment_id).update();
            }
            addMap.put("supplier_code",srm.supplier_code);
            addMap.put("initial_address_id",null);//原始提货地址
            addMap.put("initial_address_destination",null);//原始地址代码
            addMap.put("initial_address_name",null);//原始地址名称
            addMap.put("initial_supplier",null);//原始供应商
            addMap.put("initial_supplier_code",null);//原始供应商代码
            addMap.put("initial_supplier_id",null);//原始供应商ID

            if(srm.business_type.indexOf("调拨业务")>=0 || srm.business_type.indexOf('自寄业务')>=0){
                $.queryService.createUpdate("tm_srm_packing").set(addMap).eq("pallet_number", srm.pallet_number).ne("business_type",srm.business_type).update();
            }
        })
        var tm_srm_shipping_advice_list=$.queryService.select("tm_srm_shipping_advice_query").in("id", sale_notices_id_list).findAll()
        tm_srm_shipping_advice_list.forEach(function (item){
            item.push_wms='D'
        })
        //调用删除接口
        common.zj_sp_send_to_wms_common($,tm_srm_shipping_advice_list)
        //删除托盘和明细
        //1、删除托盘明细
        $.queryService.delete('tm_srm_packing_line').in("pack_information_id", srm_pack_id_list).execute();
        //2、删除托盘信息
        $.queryService.delete('tm_srm_packing').in("id", srm_pack_id_list).execute();
        //3、删除发货通知明细
        $.queryService.delete('tm_srm_shipping_advice_line').in("shipping_advice_id", sale_notices_id_list).execute();
        //4、删除发货通知
        $.queryService.delete('tm_srm_shipping_advice').in("id", sale_notices_id_list).execute();
    }
   }
    //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}

/**
* srm装箱更新
* 描述: TMS->SRM; TMS请求SRM接口,更新srm装箱表相关信息;
       1、如果生成虚拟箱号/车次，先把对应的托盘从业务装箱表直接删除，同时更新中间表更新标识。
       2、如果生成订单,则提示报错取消发放。
       3、srm装箱资料接口需同时更新中间表和业务表, 更新标识置为空。
* @param $
* @auth hss 20241209
*/
actions.srm_update_packing = function($, namespace, request, response) {
    logger.info("===================srm装箱更新========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    logger.info("国内========="+rows.size())
    //===循环处理提交记录====
    rows.forEach(function(row){
        if(aux.grant_status=="已发放"){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.srm_update_packing.grant", args, "默认内容");
        }

       //===调用公共方法====
       common.srm_update_pack_information ($, row, "dismiss");
    });
}


/**
*  批量生成虚拟箱号
* @param $
* @auth hss 20241209
*/
actions.srm_creat_boxcode = function($, namespace, request, response) {
    logger.info("=========srm_creat_boxno=============");
    var queryService = $.getQueryService()
    var actionData = request.body;
    var aux = actionData.aux;//获取弹出框数据
    var boxNo = aux.box_no;
    var rows = actionData.selectedRows;
      //===循环处理提交记录====
      var list = common.arrayList();
      rows.forEach(function(row){
        var map = common.hashMap();
        //如果已发放，则无法更新
        if(row.grant_status=="已发放"){
            var args =[row.shipment_no];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.srm_creat_boxcode.grant", args, "默认内容");
        }
         //判断是否存在该车次信息:箱号唯一;20250117
         var data =$.queryService.select("tm_srm_shipment").eq("box_code", boxNo).eq("sale_notices_id",row.sale_notices_id).findAll();
         if(data.size()>1){
             throw  '同一个发货通知下虚拟箱号不能重复,请检查'
         }
         //如果存在虚拟箱号,则赋值;如果不存在则默认返回空list
         map.put("box_no",boxNo);//虚拟箱号
         map.put("new_id",row.id);//修改的车次id
         map.put("business_type",row.business_type);
        if(data.size()==1){
            map.put("is_merge",true);//表示有合并的数据
            map.put("total_weight",row.total_weight);
            map.put("volume_per_pallet",row.volume_per_pallet);
            map.put("plastic_packaging_material",row.plastic_packaging_material);
            map.put("old_id",data.size()==0?"":data.get(0).id);//已经存在的ID
            map.put("old_shipment_no",data.size()==0?"":data.get(0).shipment_no);
        }else{
            map.put("is_merge",false);//表示没有合并的数据
        }
        list.add(map)
    });
   //查询参数返回给托盘明细页面
   response.code = "dataset";
   response.data = {
       name: "boxList",
       value: {
           "rows": list
       }
   };
}

/**
*  修改虚拟箱号
* @param $
* @auth hss 20241209
*/
actions.srm_update_boxcode = function($, namespace, request, response) {
    var actionData = request.body;
    var aux = actionData.aux;//获取弹出框数据
    var boxList = aux.boxList;
    var rows = actionData.selectedRows;
    logger.info("111======="+common.toJson(boxList));
      //===循环处理提交记录====
      boxList.forEach(function(row){
        //不合并，执行更新箱号
        if(row.is_merge==false){
           //更新虚拟箱号
           var sysn_count=$.queryService.select("tm_srm_packing").eq("srm_shipment_id", row.new_id).eq("wms_shipping_mark","1").count()
           if(sysn_count>0){
               throw '唛头已经同步到wms,不能进行此操作,请先取消唛头'
           }
           $.queryService.createUpdate("tm_srm_shipment").set("box_code", row.box_no).eq("id", row.new_id).update();
        }else{
            var volume=0,weight=0,totleMaterial=0;
            //如果合并，更新总重量体积等
            var dataList =$.queryService.select("tm_srm_packing").eq("srm_shipment_id", row.new_id).eq("business_type",row.business_type).findAll();
            dataList.forEach(function(aux){
                $.queryService.createUpdate("tm_srm_packing").set("srm_shipment_id", row.old_id).set("srm_shipment_no",row.old_shipment_no)
                                            .eq("id", aux.id).update();
                var totalWeight=aux.total_weight==null?0:aux.total_weight;
                var totalVolume=aux.volume_per_pallet==null?0:aux.volume_per_pallet;
                var totalMaterial=aux.plastic_packaging_material==null?0:aux.plastic_packaging_material;
                weight += totalWeight;
                volume += totalVolume;
                totleMaterial += totalMaterial;
            });
            //查询已经存在的箱号车次
           var olds = $.queryService.select("tm_srm_shipment").eq("id", row.old_id).find();
           if(!common.isNullOrEmpty(olds) && olds.grant_status=='已发放'){
               throw olds.shipment_no+"已发放,不能合并"
           }
           var srm_shipment_id_list=common.arrayList()
            srm_shipment_id_list.add(row.old_id)
            srm_shipment_id_list.add(row.new_id)
            var sysn_count=$.queryService.select("tm_srm_packing").in("srm_shipment_id", srm_shipment_id_list).eq("wms_shipping_mark","1").count()
            if(sysn_count>0){
                throw '唛头已经同步到wms,不能进行此操作,请先取消唛头'
            }
            //删除这个车次信息
            $.queryService.delete('tm_srm_shipment').eq("id", row.new_id).execute();
            //更新已经存在箱号的重量、体积等
            var map = common.hashMap();
                map.put("total_weight",row.total_weight + olds.total_weight);
                map.put("volume_per_pallet",row.volume_per_pallet + olds.volume_per_pallet);
                map.put("plastic_packaging_material",row.plastic_packaging_material + olds.plastic_packaging_material);
           $.queryService.createUpdate("tm_srm_shipment").set(map).eq("id", row.old_id).update();
        }

    });
}

/**
* srm装箱更新-公共方法
* 描述: TMS->SRM; TMS请求SRM接口,更新srm装箱表相关信息;
* @param $
* @auth hss 20241209
*/
common.srm_update_pack_information = function ($, srmP, status) {
    logger.info("=========srm_update_pack_information=============");
    var srmMap = common.hashMap();
        srmMap.put("packingId", Number(srmP.srm_id));//Long  packingId;装箱资料唯一标识
        srmMap.put("status", status);//dismiss驳回;pass审核通过
      logger.info("=========srmMap============="+common.toJson(srmMap));
         //调用接口
       var result = $.getSpringBean("AdapterProtocolService").output("", "srm_pack_information_update",srmMap);
        result= JSON.parse(result);
        logger.info("=========srmMap============="+common.toJson(result));
     //调用过公共日志接口方法
    common.insertInterfaceLogCommon ($,"tm_interface_log","srm_pack_information_update","SRM装箱资料表更新",common.toJson(srmMap),result,"SRM")
}


/**
* 生成运输订单-公共方法
* 描述: 根据车次或者托盘生成运输订单
* @param $  row 车次或者托盘(其中换一个托盘); dataList托盘明细
* @auth hss 20241209
*/
common.srm_create_order_release = function ($, row, dataList, checkList, allCtMap, bmMap, dtMap){

    var oreMap = common.hashMap();
    var totleVolume=0,totleWeight=0;
        oreMap.put("confirm_status","NEW");//确认状态默认新增
        oreMap.put("dispatch_status","OR_NOT_PLANNED");//调度状态默认未调度
        oreMap.put("order_type",row.order_type);//订单类型
        oreMap.put("business_type", row.business_type);//业务类型

        //提货地
        var org = $.queryService.select("md_location").eq("id",row.source_location_id).find();
        if(org==null){
            var args= [row.source_location_id];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.srm_grant_create_order.location_name", args, "默认内容");
        }
        oreMap.put("source_location_id",org.id);//提货地址ID
        oreMap.put("source_location_name",org.name);//提货地址NAME
        oreMap.put("source_location_description",org.description);//提货点详细地址
        //查询发货通知单信息
        var adviceDate =$.queryService.select("tm_srm_shipping_advice").eq("id", row.sale_notices_id).find();
        oreMap.put("project_name",adviceDate.project_name);//项目名称
        oreMap.put("project_code",adviceDate.project_code);//项目编码
        oreMap.put("dest_location_id",adviceDate.dest_id);//收货地址ID
        oreMap.put("dest_location_name",adviceDate.dest_name);//收货地址NAME
        oreMap.put("dest_location_description",adviceDate.dest_detail);//收货点详细地址
        if(row.business_type!='销售业务'){
            oreMap.put("dest_location_id",dataList[0].dest_location_id);//收货地址
            oreMap.put("dest_location_name",dataList[0].dest_location_name);
            oreMap.put("dest_location_description",dataList[0].dest_location_description);
        }
        oreMap.put("project_size",adviceDate.project_size);//项目容量
        oreMap.put("total_mw",adviceDate.project_size);//项目容量
        oreMap.put("inco_term",adviceDate.incoterm);//贸易条款
        oreMap.put("transport_mode",adviceDate.shipping_method);//运输方式
        oreMap.put("plan_arrange_date",adviceDate.start_shipping_time);//放货日期（发运开始日期）
        oreMap.put("arrange_date",adviceDate.start_shipping_time);//放货日期（发运开始日期）
        oreMap.put("delivery_time",adviceDate.start_shipping_time);//货好日期（发运开始日期）
        oreMap.put("shipping_advice_no",adviceDate.shipping_advice_no);
        oreMap.put("shipping_advice_id",adviceDate.id);//发货通知
        oreMap.put("supplier_name",row.supplier);//产品供应商
        oreMap.put("supplier_full_name",row.supplier);//产品供应商全称
        oreMap.put("srm_shipment_no",row.shipment_no==null?row.st__shipment_no:row.shipment_no);//srm车次号
        //始发地取其中一个托盘的
        oreMap.put("srm_box_no",row.box_code==null?row.st__box_code:row.box_code);//虚拟箱号
        oreMap.put("is_cq_pq",adviceDate.is_cq_pq);//是否COPQ
        oreMap.put("is_free",adviceDate.is_free);//是否免费
        oreMap.put("execute_bu","TBU");//默认bo
        oreMap.put("or_generate_source","srm");//运输订单生成来源
        oreMap.put("equipment_id",row.equipment_id);//车型/箱型
        oreMap.put("equipment",row.equipment);
        oreMap.put("dest_location_contact",adviceDate.dest_contact);//联系人
        oreMap.put("dest_location_contact_phone",adviceDate.phone);
        oreMap.put("cost_center",row.cost_center);//成本中心
        oreMap.put("pi_no",adviceDate.pi_number);//合同号
        oreMap.put("clearing_company",adviceDate.new_ac_set);//账套
        oreMap.put("is_rate_bs","0");//国内业务统一is_rate_bs='0'
        oreMap.put("bl_no",row.box_code);//送货单号赋值到委托书号

    //调用生成成本中心和预算号
    common.create_cost_center_or_budget($, oreMap, dataList, checkList, allCtMap, bmMap, dtMap)
     //===写入运输订单表===
      $.queryService.insert("tm_order_release", oreMap);

     //写入明细表,根据车次查询托盘信息
     var length=0;var equipmentN,equipmentId,newAcSet,budgetNumber;
     dataList.forEach(function(aux){
        var lineMap =common.hashMap();//明细
        if(aux.grant_status=="已发放"){
           var args= [aux.pallet_number];
           throw $.getProject().getMessageSourceAccessor().getMessage("response.srm_grant_create_order.repeat", args, "默认内容");
        }
        var contacts=$.queryService.select("tm_srm_shipping_advice").eq("id",aux.sale_notices_id).findAll("dest_contact","phone")
        var orderRelLineNo = oreMap.order_no + '-' + common.PrefixInteger((length+1),5);
            lineMap.put("order_line_no",orderRelLineNo);//行号
            lineMap.put("order_release_id",oreMap.id);//运输订单关系
            lineMap.put("order_no",oreMap.order_no);//运输订单
            lineMap.put("pallet_number",aux.pallet_number);//托盘号
            lineMap.put("business_type",aux.business_type);//业务类型
            lineMap.put("shipping_advice_id",adviceDate.id);//发货通知id
            lineMap.put("shipping_advice_no",adviceDate.shipping_advice_no);//发货通知单号
            lineMap.put("shipping_advice_line_id",aux.id);//发货通知行id
            lineMap.put("shipping_advice_line_no",aux.order_no);//发货通通知行id
            lineMap.put("pallets",1);//总托数1
            lineMap.put("volume",aux.volume_per_pallet);//单个体积
            lineMap.put("weight",aux.total_weight);//单个重量
            lineMap.put("volume_per_pallet",aux.volume_per_pallet);//单托体积
            lineMap.put("weight_per_pallet",aux.total_weight);//单托重量
            lineMap.put("length",aux.length);//长
            lineMap.put("width",aux.width);//宽
            lineMap.put("height",aux.height);//高
            lineMap.put("execute_bu","TBU");//默认bo
            lineMap.put("batch_no",aux.batch_no);//批次号
            lineMap.put("site_no",aux.site_no);//地块
            lineMap.put("supplier",aux.supplier);//供应商
            lineMap.put("initial_supplier",aux.initial_supplier);//原始供应商
            lineMap.put("initial_supplier_id",aux.initial_supplier_id);//原始供应商ID
            lineMap.put("initial_supplier_code",aux.initial_supplier_code);//原始供应商代码
            lineMap.put("initial_address_id",aux.initial_address_id);//原始提货地址ID
            lineMap.put("initial_address_name",aux.initial_address_name);//原始提货地址NAME
            lineMap.put("source_location_id",aux.source_location_id);//提货地id
            lineMap.put("source_location_name",aux.source_location_name);//提货地名称
            lineMap.put("source_destination",aux.source_destination);//提货地详细地址
            lineMap.put("package_type",aux.package_type);//包装类型
            lineMap.put("plastic_packaging_material",aux.plastic_packaging_material);//塑料包材含量
            lineMap.put("project_code",aux.project_code);//项目编码
            lineMap.put("project_name",aux.project_name);//项目名称
            lineMap.put("customer_id",aux.customer_id);//客户
            lineMap.put("customer_name",aux.customer_name);//客户名称
            lineMap.put("dest_location_id",aux.dest_location_id);//收货地址
            lineMap.put("dest_location_name",aux.dest_location_name);
            lineMap.put("dest_location_description",aux.dest_location_description);
            lineMap.put("dest_supplier_id",aux.dest_supplier_id);//收货供应商
            lineMap.put("dest_supplier",aux.dest_supplier);
            lineMap.put("srm_shipment_no",aux.st__shipment_no==null?row.shipment_no:aux.st__shipment_no);//srm车次号
            lineMap.put("srm_box_no",aux.st__box_code==null?row.box_code:aux.st__box_code);//虚拟箱号
            lineMap.put("equipment",aux.equipment);//箱型车型
            lineMap.put("equipment_id",aux.equipment_id);
            lineMap.put("sales_route",aux.sales_route);//销售路径
            lineMap.put("new_ac_set",aux.new_ac_set);//账套
            lineMap.put("ac_set",aux.new_ac_set);//结算公司
            lineMap.put("packing_list_no",aux.packing_list_no);//装箱单号
            lineMap.put("qty",aux.qty);//数量
            lineMap.put("specification",aux.specification);//规格
            lineMap.put("cost_center",common.isNullOrEmptyNew(aux.cost_center)==true?row.cost_center:aux.cost_center);//成本中心
            lineMap.put("budget_number",aux.budget_number);//预算号
            lineMap.put("pi_no",aux.pi_number);//合同号--同步到明细
            lineMap.put("net_weight",aux.net_weight);//净重
            lineMap.put("storage_require",adviceDate.storage_require);//存放要求
            lineMap.put("dest_contact",contacts[0].dest_contact);//联系人
            lineMap.put("dest_phone",contacts[0].phone);//电话

          $.queryService.insert("tm_order_release_line", lineMap);

        totleWeight += aux.total_weight;
        totleVolume += aux.volume_per_pallet;
        equipmentN= aux.equipment;//车型箱型
        equipmentId= aux.equipment_id;
        newAcSet = aux.new_ac_set;
        budgetNumber=aux.budget_number;
        length++;
        //更新发放状态
        $.queryService.createUpdate("tm_srm_packing").set("grant_status", "已发放").eq("id", aux.id).update();
          //===查询托盘对应的料号====
          var itemList =$.queryService.select("tm_srm_packing_line").eq("pack_information_id", aux.id).findAll();
          itemList.forEach(function(itm){
            var itemMap =common.hashMap();
              itm.put("id",null)
              itm.put("order_release_line_id",lineMap.id);//order_release_line的id
              itm.put("order_release_id",oreMap.id);//基础订单id
              itm.put("order_release_no",oreMap.order_no);//基础订单号
              itemMap.putAll(itm)
              $.queryService.insert("tm_order_release_item", itemMap);
          });
     });
     var upMap = common.hashMap();
     upMap.put("weight_per_pallets",dataList.size()>0?dataList.get(0).total_weight:null);//单托重量
     upMap.put("volume_per_pallets",dataList.size()>0?dataList.get(0).volume_per_pallet:null);//单托体积
     upMap.put("lwh_per_pallets",dataList.size()>0?dataList.get(0).length+'*'+dataList.get(0).length+'*'+dataList.get(0).length:null);//单托长宽高
     upMap.put("pallets",dataList.size());//托数
     upMap.put("weight",totleWeight);//总重量
     upMap.put("volume",totleVolume);//总体积
     upMap.put("new_ac_set",newAcSet);//账套
     upMap.put("budget_number",common.isNullOrEmptyNew(adviceDate.budget_number)==true?budgetNumber:adviceDate.budget_number);//预算号

     if(row.equipment=="" && row.equipment==null){
        upMap.put("equipment_id",equipmentId);//车型/箱型
        upMap.put("equipment",equipmentN);
     }
     //更新订单
     $.queryService.createUpdate("tm_order_release").set(upMap).eq("id", oreMap.id).update()

}

/**
* srm发放运输订单--调拨业务
* 描述: 选择托盘信息,根据srm托盘信息进行发放,生成运输订单(仅限国内调拨);多个托盘生成一个运输订单
* @param $
* @auth hss 20250116
*/
actions.srm_grant_create_order_db = function($, namespace, request, response) {
    logger.info("===================开始执行》srm根据调拨单发放生成运输订单========================");
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var orl = rows.get(0);//第一个托盘的信息
    var allCtMap = common.hashMap();//成本中心map
    var bmMap = common.hashMap();//成本中心map
    var dtMap = common.hashMap();//默认成本中心
     //查询枚举进行赋值成本中心map
      var  checkList =$.queryService.select("md_base_data").isNull("is_active").eq("execute_bu","TBU")
                                                                .eq("query_type", "COST_CENTER_TO_CC_TYPE").findAll();
        checkList.forEach(function(ck){
                allCtMap.put(ck.sou1,ck.des)
        })
        //查询预算号信息
        var budgetNumber= $.queryService.select("md_base_data").isNull("is_active").eq("execute_bu","TBU")
                                                                .eq("query_type", "BUSINESS_TYPE_TO_ERP_TYPE").findAll();
        budgetNumber.forEach(function(bm){
            if(bm.sou1!=null) {
                bmMap.put(bm.sou1+bm.sou3,bm.des);
            }else{
                bmMap.put(bm.sou3,bm.des);
            }
        })
        //查询默认成本中心
        var dtCenter= $.queryService.select("md_base_data").isNull("is_active").eq("execute_bu","TBU")
                                                                .eq("query_type", "DEFAULT_COST_CENTER").findAll();
        dtCenter.forEach(function(dt){
              dtMap.put(dt.sou1,dt.des);
        })
  logger.info("bmMap==============="+bmMap)
   //调用生成运输订单公共方法
    common.srm_create_order_release($, orl, rows, checkList, allCtMap, bmMap, dtMap);
}


/**
* srm发放运输订单--正常销售业务
* 描述: 选择车次信息,根据srm车次信息进行发放,生成运输订单(仅限国内);一个车次生成一个运输订单
* @param $
* @auth hss 20241202
*/
actions.srm_grant_create_order = function($, namespace, request, response) {
    logger.info("===================开始执行》srm根据车次发放生成运输订单========================");
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var allCtMap = common.hashMap();//成本中心map
    var bmMap = common.hashMap();//成本中心map
    var dtMap = common.hashMap();//默认成本中心
     //查询枚举进行赋值成本中心map
      var  checkList =$.queryService.select("md_base_data").isNull("is_active").eq("execute_bu","TBU")
                                                                .eq("query_type", "COST_CENTER_TO_CC_TYPE").findAll();
        checkList.forEach(function(ck){
                allCtMap.put(ck.sou1,ck.des)
        })
        //查询预算号信息
        var budgetNumber= $.queryService.select("md_base_data").isNull("is_active").eq("execute_bu","TBU")
                                                                .eq("query_type", "BUSINESS_TYPE_TO_ERP_TYPE").findAll();
        budgetNumber.forEach(function(bm){
             if(bm.sou1!=null) {
                bmMap.put(bm.sou1+bm.sou3,bm.des);
            }else{
                bmMap.put(bm.sou3,bm.des);
            }
        })
        //查询默认成本中心
        var dtCenter= $.queryService.select("md_base_data").isNull("is_active").eq("execute_bu","TBU")
                                                                .eq("query_type", "DEFAULT_COST_CENTER").findAll();
        dtCenter.forEach(function(dt){
              dtMap.put(dt.sou1,dt.des);
        })
     //===循环处理车次信息====
     rows.forEach(function(row){
          //写入明细表,根据车次查询托盘信息
          var dataList =$.queryService.select("tm_srm_packing").eq("srm_shipment_id", row.id).eq("order_type",row.order_type)
                                                     .eq("business_type",row.business_type).findAll();

          //===调用生成运输订单公共方法====
           common.srm_create_order_release($, row, dataList, checkList, allCtMap, bmMap, dtMap);

         //更新车次表发放状态
         $.queryService.createUpdate("tm_srm_shipment").set("grant_status", "已发放").eq("id", row.id).update();
     });

    //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}



/**
* srm取消发放运输订单
* 描述: 选择车次信息,根据srm车次信息进行取消发放,删除运输订单(仅限国内)
* @param $
* @auth hss 20241202
*/
actions.srm_cancel_create_order = function($, namespace, request, response) {
    logger.info("===================开始执行》srm根据车次取消发放运输订单========================");
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
     //===循环处理车次信息====
     rows.forEach(function(row){

        var oreDate =$.queryService.select("tm_order_release").eq("srm_shipment_no", row.shipment_no).find();
        if(oreDate!=null && oreDate.confirm_status!="NEW" && oreDate.confirm_status!="CANCEL"){
            var args= [oreDate.order_no];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.srm_grant_create_order.order_no", args, "默认内容");
        }
         //根据车次查询托盘信息
         var dataList =$.queryService.select("tm_srm_packing").eq("srm_shipment_id", row.id).eq("business_type",row.business_type).eq("order_type",row.order_type).findAll();
         dataList.forEach(function(aux){
             //更新发放状态
             $.queryService.createUpdate("tm_srm_packing").set("grant_status", "未发放").eq("id", aux.id).update();
         });
          //删除料号明细
          $.queryService.delete('tm_order_release_item').eq("order_release_id", oreDate.id).execute();
          //删除运输订单明细
          $.queryService.delete('tm_order_release_line').eq("order_release_id", oreDate.id).execute();
          //===删除运输订单===
          $.queryService.delete('tm_order_release').eq("id", oreDate.id).execute();
          //更新车次表发放状态
          $.queryService.createUpdate("tm_srm_shipment").set("grant_status", "未发放").eq("id", row.id).update();
     });
      //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}

/**
* srm取消发放运输订单-调拨
* 描述: 选择托盘信息,根据srm托盘信息进行取消发放,删除运输订单(仅限国内调拨)
* @param $
* @auth hss 20250116
*/
actions.srm_cancel_create_order_db = function($, namespace, request, response) {
    logger.info("===================开始执行》srm根据托盘取消调拨发放运输订单========================");
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
     //===循环处理托盘信息====
     rows.forEach(function(row){
         //查询明细数据
         var orderRelList =$.queryService.select("tm_order_release_line_query").eq("pallet_number", row.pallet_number).eq("or__order_type",row.order_type)
                                                    .eq("business_type",row.business_type).findAll();
         logger.info("orderBaseList=="+orderRelList.size())
         orderRelList.forEach(function(ob){
            var oreDate =$.queryService.select("tm_order_base").eq("id", ob.order_base_id).find();
            if(oreDate!=null && oreDate.status!="new"){
                var args= [oreDate.order_base_no];
                throw $.getProject().getMessageSourceAccessor().getMessage("response.srm_grant_create_order.order_no", args, "默认内容");
            }
            //删除料号明细
             $.queryService.delete('tm_order_release_item').eq("order_release_line_id", ob.id).execute();
            //删除运输订单明细
            $.queryService.delete('tm_order_release_line').eq("id", ob.id).execute();
         });
         //删除之后再查询
         var orederId = orderRelList.size()==0?"":orderRelList.get(0).order_release_id;
         var orlines =$.queryService.select("tm_order_release_line").eq("order_release_id", orederId).findAll();
         if(orlines.size()==0 && orederId!=""){
            //===删除运输订单===
            $.queryService.delete('tm_order_release').eq("id", orederId).execute();
         }
         //更新发放状态
         $.queryService.createUpdate("tm_srm_packing").set("grant_status", "未发放").eq("id", row.id).update();

     });
      //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}


/**
* srm发放基础订单
* 描述: 选择车次信息,根据srm车次信息进行发放,生成基础订单(仅限国际生成order_base);多个车次生成一个基础订单(2025/2/12调整)
* @param $
* @auth hss 20241223
*/
actions.srm_grant_create_order_base = function($, namespace, request, response) {
    logger.info("===================开始执行》srm根据车次发放生成基础订单========================");
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    //获取第一条数据
    var orl = rows.get(0);
    var orbMap = common.hashMap();
    var totleVolume=0,totleWeight=0;
        orbMap.put("status","new");//状态默认新增
        orbMap.put("order_type",orl.order_type);//订单类型
        orbMap.put("business_type", orl.business_type);//业务类型
        //查询发货通知单信息
        var adviceDate =$.queryService.select("tm_srm_shipping_advice").eq("id", orl.sale_notices_id).find();
        orbMap.put("project_code",adviceDate.project_code);//项目编码
        orbMap.put("project_name",adviceDate.project_name);//项目名称
        orbMap.put("project_size",adviceDate.project_size);//项目容量
        orbMap.put("total_mw",adviceDate.project_size);//项目容量
        orbMap.put("customer",adviceDate.customer_name);//客户名称
        orbMap.put("inco_term",adviceDate.incoterm);//贸易条款
        orbMap.put("transport_mode",adviceDate.shipping_method);//运输方式
        orbMap.put("port_of_source_location_id",adviceDate.port_of_loading_id);//起运港ID
        orbMap.put("port_of_source_location_name",adviceDate.port_of_loading_name);//起运港NAME
        orbMap.put("port_of_dest_location_id",adviceDate.port_of_discharge_id);//目地港ID
        orbMap.put("port_of_dest_location_name",adviceDate.port_of_discharge_name);//目地港NAME
        orbMap.put("route",adviceDate.route);//目的航线
        orbMap.put("dest_location_id",adviceDate.dest_id);//目的地ID
        orbMap.put("dest_location_name",adviceDate.dest_name);//目的地名称
        orbMap.put("plan_arrange_date",adviceDate.arrange_date);//放货日期（发运开始日期）
        orbMap.put("arrange_date",adviceDate.arrange_date);//放货日期（发运开始日期）
        orbMap.put("rr_quarter",adviceDate.rr_quarter);//销售确认季度
        orbMap.put("sales_area",adviceDate.sales_area);//销售区域
        orbMap.put("region",adviceDate.sales_area);//发货区域
        orbMap.put("is_cq_pq",adviceDate.is_cq_pq);//是否COPQ
        orbMap.put("is_free",adviceDate.is_free);//是否免费
        orbMap.put("shipping_advice_id",adviceDate.id);//发货通知
        orbMap.put("execute_bu","TBU");//默认bo
        orbMap.put("srm_shipment_no",orl.shipment_no);//srm车次号
        orbMap.put("srm_box_no",orl.box_code);//虚拟箱号
        orbMap.put("ob_generate_source","srm");//订单生成来源
        orbMap.put("equipment_id",orl.equipment_id);//车型/箱型
        orbMap.put("equipment_group",orl.equipment);
        orbMap.put("shipper",adviceDate.shipper);//Shipper
        orbMap.put("consignee",adviceDate.consignee);//Consignee
        orbMap.put("notify_party",adviceDate.notify_party);//NotifyParty
        orbMap.put("file_require",adviceDate.file_require);//文件要求
        orbMap.put("opi_number",adviceDate.pi_number);//合同号
        orbMap.put("new_ac_set",adviceDate.new_ac_set);//账套
        orbMap.put("clearing_company",adviceDate.new_ac_set);//结算公司

     //===写入基础订单表===
      $.queryService.insert("tm_order_base", orbMap);
     //===循环处理车次信息====
     var dataList,length=0,countQty=0;
     var equipmentN,equipmentId,newAcSet="";
     var sourceLocationId;
     var upMap = common.hashMap();
     rows.forEach(function(row){
         //写入明细表,根据车次查询托盘信息
         dataList =$.queryService.select("tm_srm_packing").eq("srm_shipment_id", row.id).eq("order_type",row.order_type)
                                                       .eq("business_type",row.business_type).findAll();
         var obs= $.queryService.select("tm_order_base_line").eq("order_base_id",orbMap.id).eq("srm_box_no",row.box_code).findAll("id")
         if(obs.size()>0){
             throw "存在重复虚拟箱号"+row.box_code+",不能发放"
         }
         dataList.forEach(function(aux){
            var lineMap =common.hashMap();//明细
            if(aux.grant_status=="已发放"){
               var args= [aux.pallet_number];
               throw $.getProject().getMessageSourceAccessor().getMessage("response.srm_grant_create_order.repeat", args, "默认内容");
            }
            var orderBaseLineNo = orbMap.order_base_no + '-' + common.PrefixInteger((length+1),5);
                lineMap.put("order_base_line_no",orderBaseLineNo);//行号
                lineMap.put("order_base_id",orbMap.id);//基础订单关系
                lineMap.put("shipping_advice_id",aux.sale_notices_id);//发货通知id关系
                lineMap.put("shipping_advice_no",adviceDate.shipping_advice_no);//发货通知单号
                lineMap.put("shipping_advice_line_id",aux.id);//发货通知行id
                lineMap.put("shipping_advice_line_no",aux.order_no);//发货通通知行id
                lineMap.put("inco_term",adviceDate.incoterm);//贸易条款
                lineMap.put("srm_shipment_no",row.shipment_no);//TMS车次号
                lineMap.put("srm_box_no",row.box_code);//虚拟箱号
                lineMap.put("pallet_number",aux.pallet_number);//托盘号
                lineMap.put("batch_no",aux.batch_no);//批次号
                lineMap.put("site_no",aux.site_no);//地块
                lineMap.put("supplier",aux.supplier);//供应商
                lineMap.put("initial_supplier",aux.initial_supplier);//原始供应商
                lineMap.put("initial_supplier_id",aux.initial_supplier_id);//原始供应商ID
                lineMap.put("initial_supplier_code",aux.initial_supplier_code);//原始供应商代码
                lineMap.put("initial_address_id",aux.initial_address_id);//原始提货地址ID
                lineMap.put("initial_address_name",aux.initial_address_name);//原始提货地址NAME
                lineMap.put("source_location_id",aux.source_location_id);//提货地id
                lineMap.put("source_location_name",aux.source_location_name);//提货地名称
                lineMap.put("source_destination",aux.source_destination);//提货地详细地址
                lineMap.put("dest_location_id",aux.dest_location_id);//收货地址
                lineMap.put("dest_location_name",aux.dest_location_name);
                lineMap.put("dest_location_detail",aux.dest_location_description);
                lineMap.put("package_type",aux.package_type);//包装类型
                lineMap.put("pallets",1);//总托数1
                lineMap.put("volume_per_pallet",aux.volume_per_pallet);//单个体积
                lineMap.put("weight_per_pallet",aux.total_weight);//单个重量
                lineMap.put("total_weight",aux.total_weight);//总毛重
                lineMap.put("unit_length",aux.length);//长
                lineMap.put("unit_width",aux.width);//宽
                lineMap.put("unit_height",aux.height);//高
                lineMap.put("plastic_packaging_material",aux.plastic_packaging_material);//塑料包材含量
                lineMap.put("execute_bu","TBU");//默认bo
                lineMap.put("project_code",aux.project_code);//项目编码
                lineMap.put("project_name",aux.project_name);//项目名称
                lineMap.put("customer_id",aux.customer_id);//客户
                lineMap.put("customer_name",aux.customer_name);//客户名称
                lineMap.put("equipment",aux.equipment);//箱型车型
                lineMap.put("equipment_id",aux.equipment_id);
                lineMap.put("sales_route",aux.sales_route);//销售路径
                lineMap.put("new_ac_set",aux.new_ac_set);//账套
                lineMap.put("ac_set",aux.new_ac_set);//结算公司
                lineMap.put("packing_list_no",aux.packing_list_no);//装箱单号
                lineMap.put("qty",aux.qty);//数量
                lineMap.put("specification",aux.specification);//规格
                lineMap.put("pi_no",aux.pi_number);//合同号--同步到明细
                lineMap.put("net_weight",aux.net_weight);//净重

              $.queryService.insert("tm_order_base_line", lineMap);
            totleWeight += aux.total_weight;
            totleVolume += aux.volume_per_pallet;
            equipmentN= aux.equipment;//车型箱型
            equipmentId= aux.equipment_id;
            newAcSet = aux.new_ac_set;
            length++;
            //更新发放状态
            $.queryService.createUpdate("tm_srm_packing").set("grant_status", "已发放").eq("id", aux.id).update();
            //===查询托盘对应的料号====
            var itemList =$.queryService.select("tm_srm_packing_line").eq("pack_information_id", aux.id).findAll();
            itemList.forEach(function(itm){
                var itemMap =common.hashMap();
                itm.put("id",null)
                itm.put("order_base_line_id",lineMap.id);//order_base_line的id
                itm.put("order_base_id",orbMap.id);//基础订单id
                itm.put("order_base_no",orbMap.order_base_no);//基础订单号
                itemMap.putAll(itm)
                $.queryService.insert("tm_order_base_item", itemMap);
            });
            sourceLocationId=aux.source_location_id;
            upMap.put("source_location_id",aux.source_location_id);//始发地，随机一个托盘
            upMap.put("source_location_name",aux.source_location_name);//始发地名称

         });
          countQty+=dataList.size();
         //更新车次表发放状态
         $.queryService.createUpdate("tm_srm_shipment").set("grant_status", "已发放").eq("id", row.id).update();
     });
        upMap.put("weight_per_pallet",dataList.size()>0?dataList.get(0).total_weight:null);//单托重量
        upMap.put("volume_per_pallet",dataList.size()>0?dataList.get(0).volume_per_pallet:null);//单托体积
        upMap.put("pallets",countQty);//托数
        upMap.put("total_count",countQty);//数量
        upMap.put("total_weight",totleWeight);//总重量
        upMap.put("total_volume",totleVolume);//总体积
        upMap.put("new_ac_set",newAcSet);//账套
        //查询供对应地址的供应商

        var lcoationL =$.queryService.select("md_transportation_query").eq("id", sourceLocationId).findAll("cyz__id","cyz__name","cyz__full_name");
         //取提货地址上对应的供应商
         upMap.put("supplier_id",lcoationL.size()==0?"":lcoationL.get(0).cyz__id);
         upMap.put("supplier_name",lcoationL.size()==0?"":lcoationL.get(0).cyz__name);//产品供应商
         upMap.put("supplier_full_name",lcoationL.size()==0?"":lcoationL.get(0).cyz__full_name);//产品供应商全称
        if(orl.equipment=="" && orl.equipment==null){
            upMap.put("equipment_id",equipmentId);//车型/箱型
            upMap.put("equipment",equipmentN);
         }
     //更新订单
     $.queryService.createUpdate("tm_order_base").set(upMap).eq("id", orbMap.id).update();
    //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}


/**
* srm取消发放基础订单
* 描述: 选择车次信息,根据srm车次信息进行取消发放,删除基础订单(仅限国际)
* @param $
* @auth hss 20241202
*/
actions.srm_cancel_create_order_base = function($, namespace, request, response) {
    logger.info("===================开始执行》srm根据车次取消发放基础订单========================");
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
     //===循环处理车次信息====
     rows.forEach(function(row){
         //查询明细数据
         var orderBaseList =$.queryService.select("tm_order_base_line").eq("srm_shipment_no", row.shipment_no).findAll();
         logger.info("orderBaseList=="+orderBaseList.size())
          orderBaseList.forEach(function(ob){
            var oreDate =$.queryService.select("tm_order_base").eq("id", ob.order_base_id).find();
            logger.info("oreDate.status==="+oreDate.status)
            if(oreDate!=null && (oreDate.status!="new" && oreDate.status!="release_cancel")){
                var args= [oreDate.order_base_no];
                throw $.getProject().getMessageSourceAccessor().getMessage("response.srm_grant_create_order.order_no", args, "默认内容");
            }
            //删除料号明细
             $.queryService.delete('tm_order_base_item').eq("order_base_line_id", ob.id).execute();
            //删除订单明细
            $.queryService.delete('tm_order_base_line').eq("id", ob.id).execute();
         });
         //删除之后再查询
         var orederBaseId = orderBaseList.size()==0?"":orderBaseList.get(0).order_base_id;
         var orlines =$.queryService.select("tm_order_base_line").eq("order_base_id", orederBaseId).findAll();
         if(orlines.size()==0 && orederBaseId!=""){
            //===删除基础订单===
            $.queryService.delete('tm_order_base').eq("id", orederBaseId).execute();
         }
          //根据车次查询托盘信息
          var dataList =$.queryService.select("tm_srm_packing").eq("srm_shipment_id", row.id).eq("business_type",row.business_type).eq("order_type",row.order_type).findAll();
          dataList.forEach(function(aux){
             //更新发放状态
             $.queryService.createUpdate("tm_srm_packing").set("grant_status", "未发放").eq("id", aux.id).eq("business_type",row.business_type).eq("order_type",row.order_type).update();
         });
          //更新车次表发放状态
          $.queryService.createUpdate("tm_srm_shipment").set("grant_status", "未发放").eq("id", row.id).eq("business_type",row.business_type).eq("order_type",row.order_type).update();
     });
      //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}


//导出配载(新)
servletActions.tmSrmPackingSearchExcelOut = function($, queryName, request, httpResponse){
  logger.info("======tmSrmPackingSearchExcelOut======开始======")
  var rows = request.body.selectedRows;
  logger.info("======rows======" + rows);
  if (rows.length <= 0) {
    throw '请勾选至少一条数据导出'
  }
  //一、数据查询
  var tmSrmPackingIdList = common.arrayList();
  var tmSrmPackingIdStr = '';
  var tmSrmPackingIdCount1 = 0;
  var tmSrmPackingIdCount2 = 0;
  var dataList = common.arrayList();
  var dataList1 = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    tmSrmPackingIdCount1++;
    tmSrmPackingIdCount2++;
    if (tmSrmPackingIdCount1 <= 500) {
        tmSrmPackingIdStr = getWhereInStr(tmSrmPackingIdStr,rows[i].id);
    }else {
      var dataSql = "select pallet.business_type, pallet.order_type, pallet.batch_no, pallet.site_no, pallet.packing_list_no, pallet.project_code, pallet.project_name, ssa.incoterm, pallet.supplier, pallet.source_destination, pallet.dest_supplier, pallet.dest_location_description, pallet.equipment, pallet.new_ac_set, line.product_name, line.item_goods, line.weight_per, line.qty, line.packing_specification, line.net_weight, pallet.total_weight, line.gross_weight, pallet.volume_per_pallet, pallet.length, pallet.width, pallet.height, pallet.specification, pallet.pallet_number, pallet.plastic_packaging_material, pallet.package_type, 1 as pkgs from tri_tm_srm_packing_line line left join tri_tm_srm_packing pallet on pallet.id = line.pack_information_id left join tri_tm_srm_shipping_advice ssa on ssa.id = pallet.sale_notices_id where pallet.id in ("+ tmSrmPackingIdStr +") order by pallet.pallet_number desc"
      // logger.info("======dataSql======" + dataSql);
      var dataList1 = $.queryService.jdbcTemplate.queryForList(dataSql)
      // logger.info("======dataList1======" + dataList1);
      dataList.addAll(dataList1);
      tmSrmPackingIdCount1 = 0;
      tmSrmPackingIdStr = '';
      tmSrmPackingIdStr = getWhereInStr(tmSrmPackingIdStr,rows[i].id);
    }

    if (tmSrmPackingIdCount2 == rows.length && tmSrmPackingIdStr != '') {
      var dataSql = "select pallet.business_type, pallet.order_type, pallet.batch_no, pallet.site_no, pallet.packing_list_no, pallet.project_code, pallet.project_name, ssa.incoterm, pallet.supplier, pallet.source_destination, pallet.dest_supplier, '' as dest_location_description, pallet.equipment, pallet.new_ac_set, line.product_name, line.item_goods, line.weight_per, line.qty, line.packing_specification, line.net_weight, pallet.total_weight, line.gross_weight, pallet.volume_per_pallet, pallet.length, pallet.width, pallet.height, pallet.specification, pallet.pallet_number, pallet.plastic_packaging_material, pallet.package_type, 1 as pkgs from tri_tm_srm_packing_line line left join tri_tm_srm_packing pallet on pallet.id = line.pack_information_id left join tri_tm_srm_shipping_advice ssa on ssa.id = pallet.sale_notices_id where pallet.id in ("+ tmSrmPackingIdStr +") order by pallet.pallet_number desc"
      // logger.info("======dataSql======" + dataSql);
      var dataList1 = $.queryService.jdbcTemplate.queryForList(dataSql)
      // logger.info("======dataList1======" + dataList1);
      dataList.addAll(dataList1);
      tmSrmPackingIdCount1 = 0;
      tmSrmPackingIdStr = '';
    }
  }
  if (dataList.length <= 0) {
    throw '勾选的托盘无货物明细，无法导出'
  }
  var dataMapByPalletNumber = common.hashMap();
  for (var i = 0; i < dataList.length; i++) {
    if (!dataMapByPalletNumber[dataList[i].pallet_number]) {
      var list = common.arrayList();
      list.add(dataList[i])
      dataMapByPalletNumber.put(dataList[i].pallet_number, list)
    }else {
      dataMapByPalletNumber.get(dataList[i].pallet_number).add(dataList[i]);
    }
  }

    // 2. 将分组转换为数组并按【装箱单号→供应商】排序
    var sortedGroups = [];
    // 遍历所有分组，收集到数组中
    for (var key in dataMapByPalletNumber) {
        var group = dataMapByPalletNumber.get(key);
        // 为了排序，取分组中第一个元素的supplier和packing_list_no作为排序依据
        sortedGroups.push({
            key: key,
            list: group,
            supplier: group.length > 0 ? (group[0].supplier || '') : '',
            packingListNo: group.length > 0 ? (group[0].packing_list_no || '') : '' // 装箱单号字段
        });
    }

    // 核心：自定义自然排序函数
    function naturalCompare(aStr, bStr) {
        // 正则拆分：非数字前缀 + 数字部分 + 剩余字符（兼容带前缀的单号，如001CN、Z10、10AB）
        var regex = /(\D*)(\d+)(.*)/;
        var aParts = aStr.toLowerCase().match(regex) || ['', aStr, '', ''];
        var bParts = bStr.toLowerCase().match(regex) || ['', bStr, '', ''];

        // 第一步：比较非数字前缀（如CN、Z等）
        var prefixCompare = aParts[1].localeCompare(bParts[1]);
        if (prefixCompare !== 0) {
            return prefixCompare;
        }

        // 第二步：比较数字部分（转数值，而非字符串）
        var aNum = parseInt(aParts[2], 10) || 0;
        var bNum = parseInt(bParts[2], 10) || 0;
        if (aNum !== bNum) {
            return aNum - bNum;
        }

        // 第三步：数字部分相同，比较剩余字符（如001CN1和001CN2）
        return aParts[3].localeCompare(bParts[3]);
    }

    // 重新排序：先按装箱单号自然排序，再按供应商排序
    sortedGroups.sort(function(a, b) {
        // 第一步：按装箱单号自然排序（解决10在9前面的问题）
        var packingCompare = naturalCompare(a.packingListNo, b.packingListNo);

        // 如果装箱单号不同，直接按自然排序结果；如果相同，再按供应商排序
        if (packingCompare !== 0) {
            return packingCompare;
        }

        // 第二步：装箱单号相同时，按供应商字母顺序排序
        var supplierA = a.supplier.toLowerCase();
        var supplierB = b.supplier.toLowerCase();
        return supplierA.localeCompare(supplierB);
    });
    logger.info("====查出来的数据为"+common.toJson(dataList))
  //二、创建工作簿
  var workbook = new HSSFWorkbook();  //创建工作簿
  var sheet1 = workbook.createSheet("sheet1"); //创建sheet页
  //一个字符256列宽-一个汉字占两个字符
  sheet1.setColumnWidth(0, 12*256);  //列宽	Type of service 业务类型
  sheet1.setColumnWidth(1, 12*256);  //列宽	订单类型
  sheet1.setColumnWidth(2, 12*256);  //列宽	Batch NO 批次
  sheet1.setColumnWidth(3, 12*256);  //列宽	SITE NO 地块
  sheet1.setColumnWidth(4, 12*256);  //列宽	Packing List No 装箱单号
  sheet1.setColumnWidth(5, 12*256);  //列宽	ProjectNO 项目编码
  sheet1.setColumnWidth(6, 12*256);  //列宽	Project 项目名称
  sheet1.setColumnWidth(7, 12*256);  //列宽	Forwarder 货代
  sheet1.setColumnWidth(8, 12*256);  //列宽	Term 条款
  sheet1.setColumnWidth(9, 14*256);  //列宽	Project Country 项目地
  sheet1.setColumnWidth(10, 14*256);  //列宽	B/L  提单号
  sheet1.setColumnWidth(11, 20*256);  //列宽	Supplier 生产供应商
  sheet1.setColumnWidth(12, 20*256);  //列宽	Supplier's address 供应商提货地址
  sheet1.setColumnWidth(13, 20*256);  //列宽	模式
  sheet1.setColumnWidth(14, 20*256);  //列宽	Loading point 装箱点
  sheet1.setColumnWidth(15, 20*256);  //列宽	Pick up address 提货地址
  sheet1.setColumnWidth(16, 20*256);  //列宽	Loading Date装箱时间
  sheet1.setColumnWidth(17, 20*256);  //列宽	Containers 集装箱/车数
  sheet1.setColumnWidth(18, 20*256);  //列宽	Type 箱/车型
  sheet1.setColumnWidth(19, 20*256);  //列宽	Chinese name 中文品名
  sheet1.setColumnWidth(20, 20*256);  //列宽	English name 英文品名
  sheet1.setColumnWidth(21, 20*256);  //列宽	HS CODE
  sheet1.setColumnWidth(22, 20*256);  //列宽	Account 账套
  sheet1.setColumnWidth(23, 20*256);  //列宽	Material NO 料号
  sheet1.setColumnWidth(24, 20*256);  //列宽	Part No 零件号
  sheet1.setColumnWidth(25, 20*256);  //列宽	Specifications 规格
  sheet1.setColumnWidth(26, 20*256);  //列宽	KG/PCS 单支重量(kg)
  sheet1.setColumnWidth(27, 20*256);  //列宽	在范围内为\"\"(空白) 不在范围内为\"\"超范围
  sheet1.setColumnWidth(28, 20*256);  //列宽	Quantity/Package 单件数量
  sheet1.setColumnWidth(29, 20*256);  //列宽	Quantity数量
  sheet1.setColumnWidth(30, 20*256);  //列宽	Package Type 包装类型
  sheet1.setColumnWidth(31, 20*256);  //列宽	Package 件数
  sheet1.setColumnWidth(32, 20*256);  //列宽	Total net weight 净重(kg)件数*单件净重
  sheet1.setColumnWidth(33, 20*256);  //列宽	Total gross weight/package毛重/按件(kg)
  sheet1.setColumnWidth(34, 20*256);  //列宽	Total gross weight/material毛重/按行(kg)
  sheet1.setColumnWidth(35, 20*256);  //列宽	MEA 体积
  sheet1.setColumnWidth(36, 20*256);  //列宽	Length 长mm
  sheet1.setColumnWidth(37, 20*256);  //列宽	Width 宽mm
  sheet1.setColumnWidth(38, 20*256);  //列宽	Height 高mm
  sheet1.setColumnWidth(39, 20*256);  //列宽	Length*Width*Height 长*宽*高mm
  sheet1.setColumnWidth(40, 20*256);  //列宽	Label of Pallet 托盘标签
  sheet1.setColumnWidth(41, 20*256);  //列宽	Plastic packaging material 塑料包材含量(kg)
  sheet1.setColumnWidth(42, 20*256);  //列宽	集装箱号
  sheet1.setColumnWidth(43, 20*256);  //列宽	铅封号
  sheet1.setColumnWidth(44, 20*256);  //列宽	皮重
  sheet1.setColumnWidth(45, 20*256);  //列宽	车牌号
  sheet1.setColumnWidth(46, 20*256);  //列宽	司机姓名
  sheet1.setColumnWidth(47, 20*256);  //列宽	司机身份证
  sheet1.setColumnWidth(48, 20*256);  //列宽	司机电话
  sheet1.setColumnWidth(49, 20*256);  //列宽	Outsourced Galvanizing 是否委外镀锌

  //三、设置style
  //四、填充数据
    // a、首行数据
  var row0 = sheet1.createRow(0);  //第一行
  var cell0Value_list = ["Type of service 业务类型", "订单类型", "Batch NO 批次", "SITE NO 地块", "Packing List No 装箱单号", "ProjectNO 项目编码", "Project 项目名称", "Forwarder 货代", "Term 条款", "Project Country 项目地", "B/L  提单号", "Supplier 生产供应商", "Supplier's address 供应商提货地址", "模式", "Loading point 装箱点", "Pick up address 提货地址", "Loading Date装箱时间", "Containers 集装箱/车数", "Type 箱/车型", "Chinese name 中文品名", "English name 英文品名", "HS CODE", "Account 账套", "Material NO 料号", "Part No 零件号", "Specifications 规格", "KG/PCS 单支重量(kg)", "在范围内为\"\"(空白) 不在范围内为\"\"超范围", "Quantity/Package 单件数量", "Quantity数量", "Package Type 包装类型", "Package 件数", "Total net weight 净重(kg)件数*单件净重", "Total gross weight/package毛重/按件(kg)", "Total gross weight/material毛重/按行(kg)", "MEA 体积", "Length 长mm", "Width 宽mm", "Height 高mm", "Length*Width*Height 长*宽*高mm", "Label of Pallet 托盘标签", "Plastic packaging material 塑料包材含量(kg)", "集装箱号", "铅封号", "皮重", "车牌号", "司机姓名", "司机身份证", "司机电话", "Outsourced Galvanizing 是否委外镀锌"];
  var cell0Value_count = 0;
  var cell0Style1 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  var cell0Style2 = createCellStyleFun(workbook,false,'背景颜色','red',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  cell0Value_list.forEach(function(cell0Value){
    var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
    if(cell0Value_count==3 || cell0Value_count==12 || cell0Value_count==13 || cell0Value_count==16 || cell0Value_count==25){
      row0_cell.setCellStyle(cell0Style2);
    }else {
      row0_cell.setCellStyle(cell0Style1);
    }
    row0_cell.setCellValue(cell0Value);
    cell0Value_count++;
  })
    //b、第二行-备注行数据
  var row1 = sheet1.createRow(1);  //第一行
  var cell1Value_list = ["必填", "必填", "非必填", "非必填", "必填，唯一单号；默认供应商预配号", "必填", "必填", "非必填", "非必填", "非必填", "非必填", "调拨时必填,简称必须统一", "必填", "不必填", "必填，直发客户用作发出方，调拨时用作收货方", "必填，直发客户用作发出方，调拨时用作收货方", "必填", "必填", "必填", "非必填", "非必填", "非必填", "非必填", "必填，物料编码", "必填", "非必填", "必填", "非必填", "必填", "必填", "必填", "必填", "必填", "必填", "必填", "必填", "必填", "必填", "必填", "必填，单件", "必填", "非必填", "", "", "", "非必填", "非必填", "", "非必填", ""];
  var cell1Value_count = 0;
  var cell1Style1 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  var cell1Style2 = createCellStyleFun(workbook,false,'背景颜色','red',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    cell1Value_list.forEach(function(cell1Value){
    var row1_cell = row1.createCell(cell1Value_count);  //第一行-列
    if(cell1Value.indexOf("必填") >= 0 && cell1Value.indexOf("非必填") < 0){
      row1_cell.setCellStyle(cell1Style2);
    }else {
      row1_cell.setCellStyle(cell1Style1);
    }
    row1_cell.setCellValue(cell1Value);
    cell1Value_count++;
  })
    //c、数据行处理
  var hanghao = 2;//起始第三行
  var cellStyle = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
  var value_title_list = ["business_type", "order_type", "batch_no", "site_no", "packing_list_no", "project_code", "project_name", "Forwarder", "incoterm", "ProjectCountry", "BlNo", "supplier", "source_destination", "deliveryMode", "dest_supplier", "dest_location_description", "LoadingDate", "Containers", "equipment", "ChineseName", "EnglishName", "HsCode", "new_ac_set", "product_name", "item_goods", "packing_specification", "weight_per", "Range", "qty", "qty", "package_type", "pkgs", "net_weight", "total_weight", "gross_weight", "volume_per_pallet", "length", "width", "height", "specification", "pallet_number", "plastic_packaging_material"];
    // 3. 处理排序后的分组数据
    for (var m = 0; m < sortedGroups.length; m++) {
        var groupItem = sortedGroups[m];
        var dataListByPalletNumber = groupItem.list;

        if (dataListByPalletNumber.length > 0) {
            logger.info("==========hanghao=========" + hanghao);
            logger.info("==========hanghao+dataListByPalletNumber.length=========" + (hanghao + dataListByPalletNumber.length - 1));

            if (dataListByPalletNumber.length > 1) {
                // 处理合并列
                // var callRangeAddress3 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 4, 4);
                var callRangeAddress17 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 18, 18);
                var callRangeAddress30 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 31, 31);
                var callRangeAddress32 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 33, 33);
                var callRangeAddress34 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 35, 35);
                var callRangeAddress35 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 36, 36);
                var callRangeAddress36 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 37, 37);
                var callRangeAddress37 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 38, 38);
                var callRangeAddress38 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 39, 39);
                var callRangeAddress39 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 40, 40);
                var callRangeAddress40 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 41, 41);

                // sheet1.addMergedRegion(callRangeAddress3);
                sheet1.addMergedRegion(callRangeAddress17);
                sheet1.addMergedRegion(callRangeAddress30);
                sheet1.addMergedRegion(callRangeAddress32);
                sheet1.addMergedRegion(callRangeAddress34);
                sheet1.addMergedRegion(callRangeAddress35);
                sheet1.addMergedRegion(callRangeAddress36);
                sheet1.addMergedRegion(callRangeAddress37);
                sheet1.addMergedRegion(callRangeAddress38);
                sheet1.addMergedRegion(callRangeAddress39);
                sheet1.addMergedRegion(callRangeAddress40);
            }

            // 填充数据
            for (var i = 0; i < dataListByPalletNumber.length; i++) {
                var rown = sheet1.createRow(hanghao + i);
                for (var k = 0; k < value_title_list.length; k++) {
                    var rown_cellk = rown.createCell(k);
                    rown_cellk.setCellStyle(cellStyle);



                    if (value_title_list[k] == 'qty' || value_title_list[k] == 'power' || value_title_list[k] == 'pallets') {
                        var value = common.isNullOrEmpty(dataListByPalletNumber[i].get(value_title_list[k])) ? '' : dataListByPalletNumber[i].get(value_title_list[k]);
                    } else {
                        var value = common.isNullOrEmpty(dataListByPalletNumber[i].get(value_title_list[k])) ? '' : dataListByPalletNumber[i].get(value_title_list[k]).toString();
                    }

                    var cellValue = value;
                    if (k === 35 && value !== '') { // k=35对应MEA体积列，且数值非空
                        // 1. 先转成浮点数，避免字符串格式导致处理失败
                        var floatValue = parseFloat(value);
                        // 2. 四舍五入保留三位小数（Math.round处理：先乘1000放大，取整后再除以1000）
                        cellValue = Math.round(floatValue * 1000) / 1000;
                    }
                    if ((k === 32 || k === 33 || k===34 || k===41) && value !== '') {
                        // 1. 先转成浮点数，避免字符串格式导致处理失败
                        var floatValue = parseFloat(value);
                        // 2. 四舍五入保留两位小数（Math.round处理：先乘1000放大，取整后再除以1000）
                        cellValue = Math.round(floatValue * 100) / 100;
                    }
                    if (k == 41 || k == 38 || k == 37 || k == 36 || k == 35 || k == 34 || k == 33 || k == 32 || k == 31 || k == 29 || k == 28 || k == 26 || k == 17) {
                        rown_cellk.setCellValue(common.isNullOrEmpty(value) ? value : parseFloat(cellValue));
                    } else {
                        rown_cellk.setCellValue(cellValue);
                    }

                    if (i > 0) {
                      // if (k == 4 || k == 18 || k == 31 || k == 33 || k == 35 || k == 36 || k == 37 || k == 38 || k == 39 || k == 40 || k == 41) {
                        if (k == 18 || k == 31 || k == 33 || k == 35 || k == 36 || k == 37 || k == 38 || k == 39 || k == 40 || k == 41) {
                            rown_cellk.setCellValue('');
                        }
                    }
                }
            }

            hanghao = hanghao + dataListByPalletNumber.length;
        }
    }
  //冻结第一、二行
  sheet1.createFreezePane(0, 2);
  //设置模式字段数据集
  var dropdownOptions1 = ["调拨", "自寄"]
  var validationHelper = sheet1.getDataValidationHelper();
  // 创建一个下拉列表约束
  var constraint = validationHelper.createExplicitListConstraint(dropdownOptions1);
  // 定义单元格区域，例如A1:A10，你可以根据需要修改
  var addressList = new CellRangeAddressList(2, dataList.length+1, 13, 13); // 第三行开始，第14列---模式字段
  // 创建数据验证对象
  var validation = validationHelper.createValidation(constraint, addressList);
  // 如果需要，你可以设置下拉列表是否在单元格内显示（默认为true）
  validation.setShowErrorBox(true);
  // 应用数据验证到工作表
  sheet1.addValidationData(validation);

  //五、导出
  httpResponse.setContentType("application/octet-stream");
  httpResponse.setHeader("Content-disposition", "attachment;filename=outPutExcel.xls");
  httpResponse.flushBuffer();
  workbook.write(httpResponse.getOutputStream());
  workbook.close();
  logger.info("======tmSrmPackingSearchExcelOut======结束======")
}
servletActions.tmSrmPackingSearchExcelOut.action="tmSrmPackingSearchExcelOut"
servletActions.tmSrmPackingSearchExcelOut.transaction = true
servletActions.tmSrmPackingSearchExcelOut.transactionTimeout = 30000

function getWhereInStr(str1,str2) {
	if (str1 == '') {
		str1 = "'" + str2 + "'";
	}else {
		str1 = str1 + ",'" + str2 + "'";
	}
	return str1;
}

function createCellStyleFun(workbook,is_bold,backgroundColor,fontColor,frame_left,frame_top,frame_right,frame_bottom,fontName,fontHeight) {
  var style = workbook.createCellStyle();

  style.setAlignment(HorizontalAlignment.CENTER); //水平居中
  style.setVerticalAlignment(VerticalAlignment.CENTER); //垂直居中
  style.setWrapText(true);//设置自动换行

  if (frame_top) {
    style.setBorderTop(BorderStyle.THIN);// 上边框
    // style.setBorderTop(BorderStyle.BORDER_THIN);// 上边框
  }
  if (frame_right) {
    style.setBorderRight(BorderStyle.THIN);// 右边框
  }
  if (frame_bottom) {
    style.setBorderBottom(BorderStyle.THIN);// 下边框
  }
  if (frame_left) {
    style.setBorderLeft(BorderStyle.THIN);// 左边框
  }

  if (backgroundColor == 'grey_25_percent') {
    //设置背景颜色
    style.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if(backgroundColor == 'yellow'){
    style.setFillForegroundColor(IndexedColors.YELLOW.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if (backgroundColor == 'pale_blue') {
    style.setFillForegroundColor(IndexedColors.PALE_BLUE.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if (backgroundColor == 'light_turquoise') {
    style.setFillForegroundColor(IndexedColors.LIGHT_TURQUOISE.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if (backgroundColor == 'light_orange') {
    style.setFillForegroundColor(IndexedColors.LIGHT_ORANGE.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if (backgroundColor == 'tan') {
    style.setFillForegroundColor(IndexedColors.TAN.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }

  var font = workbook.createFont();  //创建字体
  if (is_bold) {  //是否加粗字体
    // font.setBoldweight(HSSFFont.BOLDWEIGHT_BOLD);
    font.setBold(true);
  }
  //默认字体为宋体
  font.setFontName(fontName);
  //设置字体大小
  font.setFontHeight(fontHeight);  //20=1
  // //设置字体颜色
  if (fontColor == 'red') {
    font.setColor(IndexedColors.RED.getIndex());
  }
  // //设置字体斜体
  // font.setItalic(true);
  // //设置字体下划线
  // font.setUnderline(Font.U_SINGLE);
  // //设置字体上标下标
  // font.setTypeOffset(Font.SS_SUPER);
  // //设置字体删除线
  // font.setStrikeout(true);
  style.setFont(font);

  return style;
}

common.srm_import_stowage_zc_common = function($,rows){
  var groupMap =common.hashMap();
  var zjList =common.arrayList();//自寄数组
  var dbList =common.arrayList();//调拨数组
  //对数据进行循环操作
  for (var i = 0; i < rows.length; i++) {
      var row=rows[i].header //头数据
      logger.info("row==="+common.toJson(row))
       //查询托盘对应的装箱资料数据：托盘+业务类型+订单类型+模式
       var dataM =$.queryService.select("tm_srm_packing_query").eq("pallet_number", row.pallet_number).eq("order_type",row.order_type_label)
                                                                             .eq("business_type",row.business_type_label).isNull("delivery_mode").find();
      if(row.delivery_mode!="自寄" && row.delivery_mode!="调拨" && row.delivery_mode!=null){
          var args= [row.delivery_mode];
          throw $.getProject().getMessageSourceAccessor().getMessage("response.create_srm_shipment.delivery_mode", args, "默认内容");
      }
       //根据运单号分组
     if(dataM!=null) {
          if(dataM.st__shipment_no){
              var args= [row.pallet_number];
              throw $.getProject().getMessageSourceAccessor().getMessage("response.create_srm_shipment.create", args, "默认内容");
          }
          //车型箱型 md_equipment
          var equipmentId=null;
          if(row.equipment!=null && row.equipment!=""){
              var boxCar = $.queryService.select("md_equipment").eq("code",row.equipment).findAll();
              if(boxCar.size()==0){
                  var args =[row.equipment];
                  throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.boxCar_empty", args, "默认内容");
              }
              equipmentId=boxCar.get(0).id;
          }
          if((row.delivery_mode=="调拨" || row.delivery_mode=="自寄") && (row.dest_location_id==null || row.dest_supplier_id==null)){
              var args =[row.pallet_number];
              throw $.getProject().getMessageSourceAccessor().getMessage("response.create_srm_shipment.delivery_mode_db", args, "默认内容");
           }
          var boxCode = row.st__box_code;
          var detailMap = common.hashMap();
              detailMap.put("box_code",row.st__box_code);
              detailMap.put("equipmentNo",row.equipment);
              detailMap.put("equipmentId",equipmentId);
              dataM.put("delivery_mode",row.delivery_mode);
              dataM.put("dest_location_id",row.dest_location_id);//收货地址，填写的收货地址
              dataM.put("dest_location_name",row.dest_location_name);
              dataM.put("dest_location_description",row.dest_location_description);
              dataM.put("dest_supplier_id",row.dest_supplier_id);//收货供应商
              dataM.put("dest_supplier",row.dest_supplier);
              dataM.put("dest_supplier_code",row.dest_supplier_code);
              dataM.put("packing_list_no",row.st__box_code);
              dataM.put("loading_date",row.loading_date);
              detailMap.putAll(dataM);
          if (!groupMap[boxCode]) {
              groupMap[boxCode] = [];
          }
          groupMap[boxCode].push(detailMap);
     }else{
        var args= [row.pallet_number];
       throw $.getProject().getMessageSourceAccessor().getMessage("response.srm_import_stowage_zc.empty", args, "默认内容");
     }
  }

  //根据车次信息分组之后,生成srm车次
  for (var key in groupMap) {
      var volume=0,weight=0,totleMaterial=0;
      var stMap = common.hashMap();//车次map
      var self = groupMap[key];
      var first = groupMap[key][0];//获取第一条数据
      logger.info("box========="+first.box_code);
      self.forEach(function(aux){
          //计算总和
          var totalWeight=aux.total_weight==null?0:aux.total_weight;
          var totalVolume=aux.volume_per_pallet==null?0:aux.volume_per_pallet;
          var totalMaterial=aux.plastic_packaging_material==null?0:aux.plastic_packaging_material;
          weight += totalWeight;
          volume += totalVolume;
          totleMaterial += totalMaterial;
      });
      //=======新增车次信息===========
      var Mid,shipmentNo;
          stMap.put("sale_notices_id",first.sale_notices_id);
          stMap.put("business_type",first.business_type);
          stMap.put("order_type",first.order_type);
          stMap.put("project_code",first.project_code);
          stMap.put("project_name",first.project_name);
          stMap.put("batch_no",first.batch_no);
          if(first.delivery_mode ==null || first.delivery_mode==""){
              stMap.put("supplier",first.supplier);
              stMap.put("supplier_id",first.supplier_id);
              stMap.put("source_location_id",first.source_location_id);
              stMap.put("source_location_name",first.source_location_name);
              stMap.put("source_destination",first.source_destination);
          }else{
              stMap.put("source_location_id",first.dest_location_id);//调拨地址
              stMap.put("source_location_name",first.dest_location_name);
              stMap.put("source_destination",first.dest_location_description);
              stMap.put("supplier",first.dest_supplier);//调拨供应商
              stMap.put("supplier_id",first.dest_supplier_id);
          }

          stMap.put("total_weight",weight);
          stMap.put("volume_per_pallet",volume);
          stMap.put("plastic_packaging_material",totleMaterial);
          stMap.put("box_code",first.box_code);//箱号
          stMap.put("data_source","manual");
          stMap.put("packing_list_no",first.packing_list_no);
          stMap.put("equipment",first.equipmentNo==null?first.equipment:first.equipmentNo);//车型
          stMap.put("equipment_id",first.equipmentId==null?first.equipment_id:first.equipmentId);
       var box_count=$.queryService.select("tm_srm_shipment").eq("sale_notices_id",first.sale_notices_id).eq("box_code",first.box_code).count()
       if(box_count>0){
            throw first.box_code+'在同一个发货通知下重复,请检查'
       }
      logger.info("车次map为=================="+common.toJson(stMap))

      $.queryService.insert("tm_srm_shipment", stMap); //插入车次信息表
       Mid=stMap.id;//主键id
       shipmentNo=stMap.shipment_no
      // logger.info("self=========="+common.toJson(self))
     //更新关联关系
     self.forEach(function(row){
         logger.info("更新的row为=================="+common.toJson(row))

         var smap=common.hashMap();
         row.srm_shipment_id=Mid;
         row.srm_shipment_no=shipmentNo;
       if(row.equipmentNo!=null && row.equipmentNo!=""){
           smap.put("equipment",row.equipmentNo);
           smap.put("equipment_id",row.equipmentId);
           row.put("equipment",row.equipmentNo);
           row.put("equipment_id",row.equipmentId);
        }
        //自寄和调拨单生成
        logger.info("row.delivery_mode=================="+row.delivery_mode)
        if(row.delivery_mode=="自寄"){
          zjList.add(row);
        }else if(row.delivery_mode=="调拨"){
          dbList.add(row);
        }
          smap.put("srm_shipment_id",Mid);
          smap.put("srm_shipment_no",shipmentNo);
          smap.put("delivery_mode",null);
          smap.put("packing_list_no",row.packing_list_no);
          smap.put("initial_supplier",row.supplier);//原始供应商
          smap.put("initial_supplier_id",row.supplier_id);
          smap.put("initial_supplier_code",row.supplier_code);
          smap.put("initial_address_id",row.source_location_id);//原始提货地址--方便查看
          smap.put("initial_address_name",row.source_location_name);
          smap.put("initial_address_destination",row.source_destination);
          smap.put("loading_date",row.loading_date);
          $.queryService.createUpdate("tm_srm_packing").set(smap).eq("id", row.id).update();
          //更新发货通知的装箱时间
          $.queryService.createUpdate("tm_srm_shipping_advice").set("loading_date",row.loading_date).eq("id", row.sale_notices_id).update();
    });
 }

   /*1、自寄: 赋值新增一个发货通知和明细,模式为导入自寄，订单类型调整国内支架。自寄不能生成运输订单（与调拨逻辑一致）
     2、调拨: 生成车次的同时，生成一个调拨单信息。生成调拨的时候，装箱点和装箱地址不能为空。
     3、空: 只生成车次信息
   */
   //================生成自寄单：根据托盘模式+发货通知分组生成新的单子=================
   logger.info("=======开始生成自寄======")
   var zjGpoupMap=common.hashMap();
   zjList.forEach(function(zj){
      var saleId = zj.sale_notices_id;
      var map = common.hashMap();
          map.putAll(zj);
      if (!zjGpoupMap[saleId]) {
          zjGpoupMap[saleId] = [];
      }
       zjGpoupMap[saleId].push(map);
   })
   //循环生成自寄单
   logger.info("zjGpoupMap==="+zjGpoupMap)
    var zj_push_wms_list=common.arrayList()
   for (var key in zjGpoupMap) {
      var rows = zjGpoupMap[key];
       logger.info("====这一组的数据为"+common.toJson(rows))
      var onrOrder = zjGpoupMap[key][0];//获取第一条数据
       logger.info("====第一条数据为"+common.toJson(onrOrder))
       //新增国内发货通知单，查询原单据发货通知
      var adviceDate =$.queryService.select("tm_srm_shipping_advice").eq("id", onrOrder.sale_notices_id).find();
      var origin_order_type=adviceDate.order_type
       var head_id=adviceDate.id
      var newMap = common.hashMap();
      adviceDate.id=null;
     // adviceDate.shipping_advice_no=null;
      adviceDate.order_type="国内支架";
      if(origin_order_type.indexOf("国内")>=0){
          adviceDate.business_type="国内自寄业务";
      }else{
          adviceDate.business_type="国际自寄业务";
      }
      adviceDate.delivery_mode="自寄";
      //一个正常业务单子可以生成多个自寄单，即调自寄单不能重复。加上-1、-2区分
        var shippingNo= adviceDate.shipping_advice_no;
        logger.info("shippingNo============"+shippingNo)
        var markList=$.queryService.select("tm_srm_shipping_advice").llike("shipping_advice_no", shippingNo+"-").orderBy("shipping_advice_no", "DESC").findAll("shipping_advice_no");
        if (markList.length > 0) {
            var markDate = markList[0].shipping_advice_no.toString().split('-');
            var markIndex = parseInt(markDate[markDate.length-1]) + 1;
                rateMarkId = shippingNo+'-' + common.PrefixInteger(markIndex,2);
            adviceDate.put("shipping_advice_no", rateMarkId);
          }else {
            adviceDate.put("shipping_advice_no", shippingNo+"-01");
          }
      //更新目的地
      adviceDate.put("dest_id",onrOrder.dest_location_id);//收货地址，填写的收货地址
      adviceDate.put("dest_name",onrOrder.dest_location_name);
      adviceDate.put("dest_detail",onrOrder.dest_location_description);
      newMap.putAll(adviceDate);
      newMap.put("loading_date",onrOrder.loading_date)
      newMap.put("ori_shipping_advice_id",head_id);
       //新增发货通知
      $.queryService.insert('tm_srm_shipping_advice', newMap);
      //同时更新到原发货通知上
       $.queryService.createUpdate("tm_srm_shipping_advice").eq("id", head_id).set("loading_date",onrOrder.loading_date).update()
       zj_push_wms_list.add(newMap)
      //新增明细
       var totleVolume=0,totleWeight=0;totlePlastic=0;
      rows.forEach(function(row){
          var shippList =$.queryService.select("tm_srm_packing").eq("pallet_number", row.pallet_number).eq("delivery_mode","自寄").
                                                     eq("business_type",row.business_type).eq("order_type","国内支架").count();
          if(shippList>0){
          var args =[row.pallet_number];
              throw $.getProject().getMessageSourceAccessor().getMessage("response.create_transfer_order_out.zjRepeat", args, "默认内容");
          }

          var linList = common.arrayList();//明细
          var packId = row.id;
          if(row.wms_shipping_mark=='1'){
              throw row.pallet_number+'已同步唛头,请先取消再执行此操作'
          }
          //3、同时更新原托盘地址
          var addMap =common.hashMap();
          addMap.put("initial_address_id",row.source_location_id);//原始提货地址--方便查看
          addMap.put("initial_address_name",row.source_location_name);
          addMap.put("initial_address_destination",row.source_destination);
          addMap.put("source_location_id",row.dest_location_id);//调拨地址
          addMap.put("source_location_name",row.dest_location_name);
          addMap.put("source_destination",row.dest_location_description);
          addMap.put("supplier",row.dest_supplier);//调拨供应商
          addMap.put("supplier_id",row.dest_supplier_id);
          addMap.put("supplier_code",row.dest_supplier_code);
          addMap.put("initial_supplier",row.supplier);//原始供应商
          addMap.put("initial_supplier_id",row.supplier_id);
          addMap.put("initial_supplier_code",row.supplier_code);

          $.queryService.createUpdate("tm_srm_packing").set(addMap).eq("id", packId).update();
          //4、插入对应托盘料号====
          row.put("id",null);
          row.put("sale_notices_id",newMap.id)
          row.put("order_type","国内支架");//国际变成国内
          row.put("business_type",adviceDate.business_type);
          row.put("delivery_mode","自寄");
          row.put("sale_notices_id",newMap.id);
          row.put("dest_location_id",row.dest_location_id);//收货地址，填写的收货地址
          row.put("dest_location_name",row.dest_location_name);
          row.put("dest_location_description",row.dest_location_description);
          row.put("dest_supplier_id",row.dest_supplier_id);//收货供应商
          row.put("dest_supplier",row.dest_supplier);
          row.put("dest_supplier_code",row.dest_supplier_code);
          //row.put("srm_shipment_id",null);
          //row.put("srm_shipment_no",null);
          //求和
          totleWeight += row.total_weight;
          totleVolume += row.volume_per_pallet;
          totlePlastic += row.plastic_packaging_material;
          var map =common.hashMap();
          map.putAll(row)
           //插入托盘
           $.queryService.insert("tm_srm_packing", map);
          //查询装箱资料料号明细，并插入
          var linesList =$.queryService.select("tm_srm_packing_line").eq("pack_information_id", packId).findAll();
          linesList.forEach(function(line){
              line.put("pack_information_id",map.id);
              line.put("id",null);
              linList.add(line);
          });
          //批量插入明细
         $.queryService.batchInsert('tm_srm_packing_line', linList);
      });
      //===更新重量体积====
          var upMap = common.hashMap();
          upMap.put("totle_weight",totleWeight);//总重量
          upMap.put("total_volume",totleVolume);//总体积
          upMap.put("totle_plastic_packaging",totlePlastic);//总塑料包材含量
        $.queryService.createUpdate("tm_srm_shipping_advice").set(upMap).eq("id", newMap.id).update()
   }
   common.zj_sp_send_to_wms_common($,zj_push_wms_list)
   logger.info("======开始生成调拨========")
   //============================生成调拨================================
   var dbGpoupMap=common.hashMap();
   dbList.forEach(function(db){
      var saleId = db.sale_notices_id;
      var map = common.hashMap();
          map.putAll(db);
      if (!dbGpoupMap[saleId]) {
          dbGpoupMap[saleId] = [];
      }
      dbGpoupMap[saleId].push(map);
   })
    //生成调拨单
    for (var key in dbGpoupMap) {
       var rows = dbGpoupMap[key];
       var onrOrder = dbGpoupMap[key][0];//获取第一条数据
       //新增国内发货通知单，查询原单据发货通知
       var adviceDate =$.queryService.select("tm_srm_shipping_advice").eq("id", onrOrder.sale_notices_id).find();
       var origin_order_type=adviceDate.order_type

        var head_id=adviceDate.id
       var newMap = common.hashMap();
       adviceDate.id=null;
       adviceDate.order_type="国内支架";
       adviceDate.delivery_mode="调拨";
       if(origin_order_type.indexOf("国内")>=0){
           adviceDate.business_type="国内调拨业务";
       }else{
           adviceDate.business_type="国际调拨业务";
       }
       adviceDate.put("business_type",adviceDate.business_type);//业务变成调拨
       adviceDate.put("shipping_method","1");//运输方式默认为陆运
      //一个正常业务单子可以生成多个调拨单，即调拨单号不能重复。加上-1、-2区分
      var shippingNo= adviceDate.shipping_advice_no;
      var markList=$.queryService.select("tm_srm_shipping_advice").llike("shipping_advice_no", shippingNo+"-").orderBy("shipping_advice_no", "DESC").findAll("shipping_advice_no");
      if (markList.length > 0) {
          var markDate = markList[0].shipping_advice_no.toString().split('-');
          var markIndex = parseInt(markDate[markDate.length-1]) + 1;
              rateMarkId = shippingNo+'-' + common.PrefixInteger(markIndex,2);
          adviceDate.put("shipping_advice_no", rateMarkId);
        }else {
          adviceDate.put("shipping_advice_no", shippingNo+"-01");
        }
       //更新目的地
       adviceDate.put("dest_id",onrOrder.dest_location_id);//收货地址，填写的收货地址
       adviceDate.put("dest_name",onrOrder.dest_location_name);
       adviceDate.put("dest_detail",onrOrder.dest_location_description);
       newMap.putAll(adviceDate);
       newMap.put("ori_shipping_advice_id",head_id);
       //新增发货通知
       $.queryService.insert('tm_srm_shipping_advice', newMap);
       //新增明细
         var totleVolume=0,totleWeight=0;totlePlastic=0;
       rows.forEach(function(row){
             //查询调拨是否已经生成
         var shippList =$.queryService.select("tm_srm_packing").eq("pallet_number", row.pallet_number).
                                                     like("business_type","调拨业务").eq("order_type","国内支架").count();
          logger.info("adviceList================"+shippList)
          if(shippList>0){
          var args =[row.pallet_number];
             throw $.getProject().getMessageSourceAccessor().getMessage("response.create_transfer_order_out.repeat", args, "默认内容");
          }
          var packId = row.id;
          if(row.wms_shipping_mark=='1'){
              throw row.pallet_number+'已同步唛头,请先取消再执行此操作'
          }
          //3、同时更新原托盘地址
          var addMap =common.hashMap();
          addMap.put("initial_address_id",row.source_location_id);//原始提货地址--方便查看
          addMap.put("initial_address_name",row.source_location_name);
          addMap.put("initial_address_destination",row.source_destination);
          addMap.put("source_location_id",row.dest_location_id);//调拨地址
          addMap.put("source_location_name",row.dest_location_name);
          addMap.put("source_destination",row.dest_location_description);
          addMap.put("supplier",row.dest_supplier);//调拨供应商
          addMap.put("supplier_id",row.dest_supplier_id);
          addMap.put("supplier_code",row.dest_supplier_code);
          addMap.put("initial_supplier",row.supplier);//原始供应商
          addMap.put("initial_supplier_id",row.supplier_id);
          addMap.put("initial_supplier_code",row.supplier_code);

          $.queryService.createUpdate("tm_srm_packing").set(addMap).eq("id", packId).update();
          //4、插入对应托盘料号====
          var linList = common.arrayList();//明细
          var srmMap = common.hashMap();//头
          row.put("order_type","国内支架");//国际变成国内
          row.put("business_type",adviceDate.business_type);//业务变成调拨
          row.put("delivery_mode","调拨");
          row.put("sale_notices_id",newMap.id);
          row.put("dest_location_id",row.dest_location_id);//收货地址，填写的收货地址
          row.put("dest_location_name",row.dest_location_name);
          row.put("dest_location_description",row.dest_location_description);
          row.put("dest_supplier_id",row.dest_supplier_id);//收货供应商
          row.put("dest_supplier",row.dest_supplier);
          row.put("dest_supplier_code",row.dest_supplier_code);
          row.put("id",null);
          row.put("equipment",null);//车型箱型置为空
          row.put("equipment_id",null);
           //求和
          totleWeight += row.total_weight;
          totleVolume += row.volume_per_pallet;
          totlePlastic += row.plastic_packaging_material;
          srmMap.putAll(row);
          $.queryService.insert("tm_srm_packing", srmMap);
          logger.info("srmMap.id=============="+srmMap.id)
          //查询装箱资料料号明细，并插入
          var linesList =$.queryService.select("tm_srm_packing_line").eq("pack_information_id", packId).findAll();
          linesList.forEach(function(line){
              line.put("pack_information_id",srmMap.id);
              line.put("id",null);
              linList.add(line);
          });
          $.queryService.batchInsert("tm_srm_packing_line", linList);
       });
        //===更新重量体积====
          var upMap = common.hashMap();
          upMap.put("totle_weight",totleWeight);//总重量
          upMap.put("total_volume",totleVolume);//总体积
          upMap.put("totle_plastic_packaging",totlePlastic);//总塑料包材含量
        $.queryService.createUpdate("tm_srm_shipping_advice").set(upMap).eq("id", newMap.id).update()
    }
}

// SRM发货通知明细预配载导入(新)
actions.srm_import_stowage2 = function ($,ns,request, response) {
  logger.info("==========srm_import_stowage2========start=======")
  var rows = request.getBody().selectedRows;//Excel里所有的行
  var file=request.body.aux.file  //excel文件
  logger.info("====file为"+file)
  logger.info("=======rows========" + common.toJson(rows));
  if (rows.size() <1) {
    throw '未读取到有效数据，请检查导入模板标题或信息填写是否正确'
  }
  //一、数据处理，按【】字段分组，保证新数据中是以托盘为纬度的
  //1、去除无效数据并校验，即被合并单元格的数据行
    //1.1、字段:托盘标签-pallet_number、装箱单号-st__box_code、业务类型-business_type_label、订单类型-order_type_label、项目名称-project_name、供应商提货地址-source_destination
    //1.2、数据校验：一个托盘标签的上述其他字段，均不能出现多种不同的数据
  var mapByPalletNumber1 = common.hashMap()
  var mapByPalletNumber2 = common.hashMap()
  var st__box_code_last = ''
    var palletLits=common.arrayList()
  for (var i = 0; i < rows.length; i++) {
    if (!common.isNullOrEmpty(rows[i].header.pallet_number) && !mapByPalletNumber1[rows[i].header.pallet_number]) {
      mapByPalletNumber1.put(rows[i].header.pallet_number, rows[i]);
    }
    if (common.isNullOrEmpty(rows[i].header.pallet_number) || common.isNullOrEmpty(rows[i].header.st__box_code) || common.isNullOrEmpty(rows[i].header.business_type_label) || common.isNullOrEmpty(rows[i].header.order_type_label) || common.isNullOrEmpty(rows[i].header.project_name) || common.isNullOrEmpty(rows[i].header.source_destination)) {
      //continue;
        //更新规格信息
        var pat = rows[i].header;
        if(!common.isNullOrEmpty(pat.pallet_number)){
            palletLits = $.queryService.select("tm_srm_packing").eq("pallet_number", pat.pallet_number).eq("business_type",pat.business_type).findAll();
        }
        var toList = common.arrayList();
        palletLits.forEach(function(aux){
            if(common.isNullOrEmpty(pat.lines_packing_specification)){
                throw '托盘'+ aux.pallet_number +'的规格为空'
            }
            //查询物料明细进行更新
            var linesList = $.queryService.select("tm_srm_packing_line").eq("pack_information_id", aux.id)
                .eq("product_name",pat.lines_product_name).findAll();
            linesList.forEach(function(li){
                li.put("packing_specification",pat.lines_packing_specification);
                toList.add(li);
            })
        })
        logger.info("toList.size()========="+toList.size())
        if(toList.size()>0){
            $.queryService.batchUpdate("tm_srm_packing_line",toList,"packing_specification");
        }
        continue;
    }else {
      if (!common.isNullOrEmpty(rows[i].header.st__box_code)) {
        st__box_code_last = rows[i].header.st__box_code;
      }else {
        rows[i].header.st__box_code = st__box_code_last;
      }
      if (!mapByPalletNumber2[rows[i].header.pallet_number]) {
        mapByPalletNumber2.put(rows[i].header.pallet_number, rows[i]);
      }else {
        if (rows[i].header.st__box_code != mapByPalletNumber2.get(rows[i].header.pallet_number).header.st__box_code) {
          throw '托盘'+ rows[i].header.pallet_number +'的装箱单号填写的不一致'
        }else if (rows[i].header.business_type_label != mapByPalletNumber2.get(rows[i].header.pallet_number).header.business_type_label) {
          throw '托盘'+ rows[i].header.pallet_number +'的业务类型填写的不一致'
        }else if (rows[i].header.order_type_label != mapByPalletNumber2.get(rows[i].header.pallet_number).header.order_type_label) {
          throw '托盘'+ rows[i].header.pallet_number +'的订单类型填写的不一致'
        }else if (rows[i].header.project_name != mapByPalletNumber2.get(rows[i].header.pallet_number).header.project_name) {
          throw '托盘'+ rows[i].header.pallet_number +'的项目名称填写的不一致'
        }else if (rows[i].header.source_destination != mapByPalletNumber2.get(rows[i].header.pallet_number).header.source_destination) {
          throw '托盘'+ rows[i].header.pallet_number +'的供应商提货地址填写的不一致'
        }
      }
    }
      //更新规格信息
      var pat = rows[i].header;
      if(!common.isNullOrEmpty(pat.pallet_number)){
          palletLits = $.queryService.select("tm_srm_packing").eq("pallet_number", pat.pallet_number).eq("business_type",pat.business_type).findAll();
      }
      var toList = common.arrayList();
      palletLits.forEach(function(aux){
          if(common.isNullOrEmpty(pat.lines_packing_specification)){
              throw '托盘'+ aux.pallet_number +'的规格为空'
          }
          //查询物料明细进行更新
          var linesList = $.queryService.select("tm_srm_packing_line").eq("pack_information_id", aux.id)
              .eq("product_name",pat.lines_product_name).findAll();
          linesList.forEach(function(li){
              li.put("packing_specification",pat.lines_packing_specification);
              toList.add(li);
          })
      })
      logger.info("toList.size()========="+toList.size())
      if(toList.size()>0){
          $.queryService.batchUpdate("tm_srm_packing_line",toList,"packing_specification");
      }
  }
  logger.info("=======mapByPalletNumber1========" + common.toJson(mapByPalletNumber1));
  logger.info("=======mapByPalletNumber2========" + common.toJson(mapByPalletNumber2));
  logger.info("=======mapByPalletNumber1.size()========" + mapByPalletNumber1.size());
  logger.info("=======mapByPalletNumber2.size()========" + mapByPalletNumber2.size());
  //1.3、托盘数不一致，说明有托盘没有填写正确的数据
  var message = ''
  if (mapByPalletNumber1.size() != mapByPalletNumber2.size()) {
    for (var key2 in mapByPalletNumber2) {
      mapByPalletNumber1.remove(key2)
    }

    for (var key1 in mapByPalletNumber1) {
      var palletNumber1 = mapByPalletNumber1.get(key1).header
      message = (message == '') ? message : message + ';'
      message = message + '托盘[' + palletNumber1.pallet_number + ']';
      if (common.isNullOrEmpty(palletNumber1.st__box_code)) {
        message = message + '装箱单号不能为空 '
      }
      if (common.isNullOrEmpty(palletNumber1.business_type_label)) {
        message = message + '业务类型不能为空 '
      }
      if (common.isNullOrEmpty(palletNumber1.order_type_label)) {
        message = message + '订单类型不能为空 '
      }
      if (common.isNullOrEmpty(palletNumber1.project_name)) {
        message = message + '项目名称不能为空 '
      }
      if (common.isNullOrEmpty(palletNumber1.source_destination)) {
        message = message + '供应商提货地址不能为空 '
      }
    }
  }

  //二、数据处理并调用公共方法
  var list = common.arrayList();
  for (var key1 in mapByPalletNumber2) {
    var palletNumber2 = mapByPalletNumber2.get(key1)
    palletNumber2.packing_list_no = palletNumber2.st__box_code
    list.add(palletNumber2)
  }

  logger.info("=======list========" + list);
  logger.info("=======list.length========" + list.length);
  if (list.length > 0) {
    common.srm_import_stowage_zc_common($, list);
  }else {
    throw '未读取到数据，请检查导入模板标题或信息填写是否正确2'
  }

  //返回信息
  response.code = "none";
  logger.info("=======message========" + message);
  if (message != '') {
    response.messageType = 'error';
    response.message = '操作成功！其中出错['+ mapByPalletNumber1.size() +']个托盘信息：'+message;
  }else {
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
  }
  logger.info("==========srm_import_stowage2=========end========")
}


/**
* 生成自寄
* 描述: 勾选数据生成自寄订单
* @param $
* @auth hss 20250612
*/
actions.srm_generate_self_shipping_order = function($, namespace, request, response) {
    logger.info("===================开始执行》srm生成生成自寄========================");
    var queryService = $.getQueryService()
     var actionData = request.body;
    var aux = actionData.aux;//获取弹出框数据
    var packList = aux.packList;//托盘信息
    var rows = aux.srmList;//发货通知单
    //======判断是否勾选托盘=========
   logger.info("packList=============="+packList.size())
    //判断是否收货地址和目的地是否为空
    if(common.isNullOrEmptyNew(aux.initial_supplier_id) || common.isNullOrEmptyNew(aux.initial_supplier_code) || common.isNullOrEmptyNew(aux.initial_supplier_id)){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.create_transfer_order_out.initial_supplier");
    }
    if(common.isNullOrEmptyNew(aux.initial_address_id) || common.isNullOrEmptyNew(aux.initial_address_name)){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.create_transfer_order_out.initial_address");
    }
    var supplier_count=$.queryService.select("md_supplier_query").eq("name",aux.initial_supplier).findAll("id","code")
    if(supplier_count.size()<=0){
        throw '填写的收货供应商'+aux.initial_supplier+"不存在,请检查"
    }else{
        aux.initial_supplier_id=supplier_count[0].id
        aux.initial_supplier_code=supplier_count[0].code
    }
    var initial_address_name_count=$.queryService.select("md_location_all").eq("name",aux.initial_address_name).findAll("id","description")
    if(initial_address_name_count.size()<=0){
        throw '填写的收货地址'+aux.initial_address_name+"不存在,请检查"
    }else{
        aux.initial_address_id=initial_address_name_count[0].id
        aux.description=initial_address_name_count[0].description
    }
    var listAll = common.arrayList();
    if(packList.size() ==0){
          rows.forEach(function(row){
              var saleNoticesId = row.id;
              //2、根据头表信息,匹配srm装箱资料表(即托盘数据)的信息。并插入
          var palletLits = $.queryService.select("tm_srm_packing").eq("sale_notices_id", saleNoticesId).findAll();
              listAll.addAll(palletLits)
          });
      }else{
          listAll.addAll(packList);
      }
     logger.info("listAll==============="+listAll.size())

     var head = rows.get(0);//不管勾选多少发货通知，只生成一条自寄。
     var origin_order_type=head.order_type
     var head_id=head.id
      //新增发放通知单
      var newMap = common.hashMap();
        head.id=null;
        //head.shipping_advice_no=null;
        head.order_type="国内支架";
        if(origin_order_type.indexOf("国内")>=0){
            head.business_type="国内自寄业务";//业务变成自寄业务
        }else{
            head.business_type="国际自寄业务";//业务变成自寄业务
        }
        head.delivery_mode="自寄";
         //一个正常业务单子可以生成多个自寄单，即调自寄单不能重复。加上-1、-2区分
        var shippingNo= head.shipping_advice_no;
        var markList=$.queryService.select("tm_srm_shipping_advice").llike("shipping_advice_no", shippingNo+"-").orderBy("shipping_advice_no", "DESC").findAll("shipping_advice_no");
        if (markList.length > 0) {
            var markDate = markList[0].shipping_advice_no.toString().split('-');
            var markIndex = parseInt(markDate[markDate.length-1]) + 1;
                rateMarkId = shippingNo+'-' + common.PrefixInteger(markIndex,2);
            head.put("shipping_advice_no", rateMarkId);
          }else {
            head.put("shipping_advice_no", shippingNo+"-01");
          }
        //更新目的地
        head.put("dest_id",aux.initial_address_id);//收货地址，填写的收货地址
        head.put("dest_name",aux.initial_address_name);
        head.put("dest_detail",aux.description);
        if(common.isNullOrEmpty(aux.loading_date)){
            throw '装箱时间不能为空'
        }
        head.put("loading_date",aux.loading_date);
        newMap.putAll(head);
        newMap.put("ori_shipping_advice_id",head_id);
        //新增发货通知
      $.queryService.insert('tm_srm_shipping_advice', newMap);
    var push_list=common.arrayList()
    push_list.add(newMap)
    //============新增明细=======================
    var totleVolume=0,totleWeight=0;totlePlastic=0;
    listAll.forEach(function(row){
       if(row.grant_status=="已发放"){
            throw "托盘["+row.pallet_number+"]已经发放，无法生成自寄！"
        }
        if(row.wms_shipping_mark=='1'){
            throw row.pallet_number+'已同步唛头,请先取消再执行此操作'
        }
        var shippList =$.queryService.select("tm_srm_packing").eq("pallet_number", row.pallet_number).findAll("business_type")
        var shipping_count=0
        if(shippList.size()>0){
            shippList.forEach(function (item){
                if(item.business_type.indexOf("调拨业务")>=0 || item.business_type.indexOf("自寄业务")>=0){
                    shipping_count++
                }
            })
        }
        if(shipping_count>0){
            var args =[row.pallet_number];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.create_transfer_order_out.zjRepeat", args, "默认内容");
        }
        var linList = common.arrayList();//明细
        var packId = row.id;
        //3、同时更新原托盘地址
        var addMap =common.hashMap();
        addMap.put("initial_address_id",row.source_location_id);//原始提货地址--方便查看
        addMap.put("initial_address_name",row.source_location_name);
        addMap.put("initial_address_destination",row.source_destination);
        addMap.put("source_location_id",aux.initial_address_id);//调拨地址
        addMap.put("source_location_name",aux.initial_address_name);
        addMap.put("source_destination",aux.description);
        addMap.put("supplier",aux.initial_supplier);//调拨供应商
        addMap.put("supplier_id",aux.initial_supplier_id);
        addMap.put("supplier_code",aux.initial_supplier_code);
        addMap.put("initial_supplier",row.supplier);//原始供应商
        addMap.put("initial_supplier_id",row.supplier_id);
        addMap.put("initial_supplier_code",row.supplier_code);

        $.queryService.createUpdate("tm_srm_packing").set(addMap).eq("id", packId).update();
        //4、插入对应托盘料号====
        row.put("id",null);
        row.put("sale_notices_id",newMap.id)
        row.put("order_type","国内支架");//国际变成国内
        row.put("business_type",head.business_type);
        row.put("delivery_mode","自寄");
        row.put("dest_location_id",aux.initial_address_id);//收货地址，填写的收货地址
        row.put("dest_location_name",aux.initial_address_name);
        row.put("dest_location_description",aux.description);
        row.put("dest_supplier_id",aux.initial_supplier_id);//收货供应商
        row.put("dest_supplier",aux.initial_supplier);
        row.put("dest_supplier_code",aux.initial_supplier_code);
        //求和
        totleWeight += row.total_weight;
        totleVolume += row.volume_per_pallet;
        totlePlastic += row.plastic_packaging_material;
        var map =common.hashMap();
        map.putAll(row)
          //插入托盘
          $.queryService.insert("tm_srm_packing", map);
        //查询装箱资料料号明细，并插入
        var linesList =$.queryService.select("tm_srm_packing_line").eq("pack_information_id", packId).findAll();
        linesList.forEach(function(line){
           var lineMap =common.hashMap();
            line.put("pack_information_id",map.id);
            line.put("id",null);
            lineMap.putAll(line)
            linList.add(lineMap);
        });
        //批量插入明细
        $.queryService.batchInsert('tm_srm_packing_line', linList);
    });
    //===更新重量体积====
        var upMap = common.hashMap();
        upMap.put("totle_weight",totleWeight);//总重量
        upMap.put("total_volume",totleVolume);//总体积
        upMap.put("totle_plastic_packaging",totlePlastic);//总塑料包材含量
      $.queryService.createUpdate("tm_srm_shipping_advice").set(upMap).eq("id", newMap.id).update();
      if(push_list.size()>0){
          common.zj_sp_send_to_wms_common($,push_list)
      }
       //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}


/**
* 修改物料的规格
* 描述: 点击托盘查看物料，进行修改物料规格
* @param $
* @auth hss 20241025
*/
actions.srm_packing_line_update = function($, namespace, request, response) {
    logger.info("===================开始执行》修改物料的规格========================")
    var actionData = request.body;
    var aux = actionData.aux;//获取弹出框数据
    var rows = aux.rows;
     logger.info("tm_srm_packing_line================"+common.toJson(aux))
    rows.forEach(function(row){
      //更新规格
      $.queryService.createUpdate("tm_srm_packing_line").set("packing_specification",row.packing_specification).eq("id", row.id).update();
    })
     //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
 }

/**
 * 支架基础订单回退到车次
 */
actions.tm_back_srm_packings = function($, namespace, request, response) {
    logger.info("===================支架基础订单回退托盘========================");
    var actionData = request.body;
    var rows = actionData.selectedRows;
    //获取第一条数据
    logger.info("====选择的数据为"+common.toJson(rows))
    var tm_srm_shipment_ids=common.arrayList()
    var srm_pacing_id_list=common.arrayList()
    var srm_box_no_list=common.arrayList()
    var ob_id_list=common.arrayList()
    rows.forEach(function (row){
        var ors=$.queryService.select("tm_order_release").eq("srm_box_no",row.srm_box_no).eq("order_base_id",row.order_base_id).findAll("id")
        if(ors.size()>0){
            throw row.srm_box_no+"已发放,不能回退"
        }
        ob_id_list.add(row.order_base_id)
        srm_box_no_list.add(row.srm_box_no)
        //装箱资料id
        srm_pacing_id_list.add(row.shipping_advice_line_id)
    })
    var srm_shipment_ids=$.queryService.select("tm_srm_packing").in("id",srm_pacing_id_list).findAll("srm_shipment_id")
    srm_shipment_ids.forEach(function (srm_shipment){
        tm_srm_shipment_ids.add(srm_shipment.srm_shipment_id)
    })
    //更新装箱资料的发放状态
    $.queryService.createUpdate("tm_srm_packing").set("grant_status", "未发放").in("srm_shipment_id", tm_srm_shipment_ids).eq("business_type","销售业务").update();
    //更新对应车次的发放状态
    $.queryService.createUpdate("tm_srm_shipment").set("grant_status", "未发放").in("id", tm_srm_shipment_ids).update();
    //根据车次信息删除基础订单明细
    var srm_packing_id_list=$.queryService.select("tm_srm_packing").in("srm_shipment_id",tm_srm_shipment_ids).findAll("id")
    var packing_id_list=common.arrayList()
    srm_packing_id_list.forEach(function (sem){
        packing_id_list.add(sem.id)
    })
    $.queryService.delete("tm_order_base_line").in("shipping_advice_line_id",packing_id_list).execute()
    //判断是否要删除基础订单
    ob_id_list.forEach(function (ob_id){
        var obls=$.queryService.select("tm_order_base_line").eq("order_base_id",ob_id).findAll()
        if(obls.size()<=0){
            $.queryService.delete("tm_order_base").eq("id",ob_id).execute()
        }else{
            var srm_pack_ids=common.arrayList()
            obls.forEach(function (obl){
                srm_pack_ids.add(obl.shipping_advice_line_id)
            })
            var dataList =$.queryService.select("tm_srm_packing").in("id", srm_pack_ids).findAll();
            var orls =$.queryService.select("tm_order_release_line").in("shipping_advice_line_id", srm_pack_ids).findAll();

            var length=0,countQty=0,totleWeight=0,totleVolume=0,equipmentN=0,equipmentId=0,newAcSet=0;
            var upMap=common.hashMap()
            dataList.forEach(function(aux){
                totleWeight += aux.total_weight;
                totleVolume += aux.volume_per_pallet;
                equipmentN= aux.equipment;//车型箱型
                equipmentId= aux.equipment_id;
                newAcSet = aux.new_ac_set;
                length++;
                //更新发放状态
                upMap.put("source_location_id",aux.source_location_id);//始发地，随机一个托盘
                upMap.put("source_location_name",aux.source_location_name);//始发地名称
            });
            countQty+=dataList.size();
            upMap.put("weight_per_pallet",dataList.size()>0?dataList.get(0).total_weight:null);//单托重量
            upMap.put("volume_per_pallet",dataList.size()>0?dataList.get(0).volume_per_pallet:null);//单托体积
            upMap.put("pallets",countQty);//托数
            upMap.put("total_count",countQty);//数量
            upMap.put("total_weight",totleWeight);//总重量
            upMap.put("total_volume",totleVolume);//总体积
            upMap.put("new_ac_set",newAcSet);//账套
            if(orls.length==obls.length){
                upMap.put("status","released");//全部发放
            }
            $.queryService.createUpdate("tm_order_base").set(upMap).eq("id",ob_id).update();
        }
    })
    //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}
/*自寄业务同步wms*/
actions.zj_advice_sync_to_wms = function($, namespace, request, response) {
    var rows = request.body.selectedRows;
    common.zj_sp_send_to_wms_common($,rows)
    //返回信息
    response.code = "none";
    response.message ='同步成功'
}
//支架车次添加至基础订单-打开panel
actions.tm_srm_sp_add_to_ob_panel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logger.info("===进来的rows"+common.toJson(rows))
    var map = common.hashMap();
    var shipment_no_list=common.arrayList()
    var sale_notices_id_list=common.arrayList()
    rows.forEach(function (row){
        sale_notices_id_list.add(row.sale_notices_id)
    })
    var shipment_nos =$.queryService.select("tm_srm_shipment_query").in("sale_notices_id", sale_notices_id_list).findAll("shipment_no");
    shipment_nos.forEach(function (shipment_no){
        shipment_no_list.add(shipment_no.shipment_no)
    })
    var ob_nos =$.queryService.select("tm_order_base_line_with_ob").in("srm_shipment_no", shipment_no_list).findAll("ob__order_base_no");
    var ob_no_set =new java.util.HashSet()
    //插入中间表
    var user=$.userName
    logger.info("=====user====" + user);
    var insertList = common.arrayList();
    for (var i = 0; i < ob_nos.length; i++) {
        ob_no_set.add(ob_nos[i].ob__order_base_no)
    }
    ob_no_set.forEach(function (ob){
        var insertMap = common.hashMap();
        insertMap.put("user_gid", user)
        insertMap.put("order_base_no", ob)
        insertList.add(insertMap)
    })
    $.queryService.delete("tm_srm_ob").eq("user_gid", user).execute()
    $.queryService.batchInsert("tm_srm_ob", insertList);
    logger.info("===insertList"+common.toJson(insertList))

    map.put("user_name",user)
    map.put("order_base_no",null)
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'add_to_order_base_panel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'add_to_order_base_panel.showDialog',
        'rawEventData': 'data'
    }))
}

/*车次信息添加至基础订单*/
actions.tm_srm_sp_add_to_order_base = function($, namespace, request, response) {
    var rows = request.body.aux.rows;//车次信息
    var order_base_no = request.body.aux.add_to_order_base_panel.order_base_no
    if(common.isNullOrEmpty(order_base_no)){
        throw '选择的基础订单不能为空,请检查'
    }
    var ob=$.queryService.select("tm_order_base").eq("order_base_no",order_base_no).find()
    //===循环处理车次信息====
    var dataList,length=0,countQty=0,totleWeight=0,totleVolume=0;
    var equipmentN,equipmentId,newAcSet="";
    var sourceLocationId;
    var upMap = common.hashMap();
    rows.forEach(function(row){
        var adviceDate =$.queryService.select("tm_srm_shipping_advice").eq("id", row.sale_notices_id).find();
        //写入明细表,根据车次查询托盘信息
        dataList =$.queryService.select("tm_srm_packing").eq("srm_shipment_id", row.id).eq("order_type",row.order_type)
            .eq("business_type",row.business_type).findAll();
        var obs= $.queryService.select("tm_order_base_line").eq("order_base_id",ob.id).eq("srm_box_no",row.box_code).findAll("id")
        if(obs.size()>0){
            throw order_base_no+"已存在虚拟箱号"+row.box_code+",不能重复添加"
        }
        dataList.forEach(function(aux){
            var lineMap =common.hashMap();//明细
            if(aux.grant_status=="已发放"){
                var args= [aux.pallet_number];
                throw $.getProject().getMessageSourceAccessor().getMessage("response.srm_grant_create_order.repeat", args, "默认内容");
            }
            // 查询所有符合条件的序号（无需提前排序，后续在代码中处理）
            var markList = $.queryService.select("tm_order_base_line")
                .llike("order_base_line_no", order_base_no + "-")
                .findAll("order_base_line_no");

            var maxIndex = 0; // 记录最大的数字序号

            if (markList.length > 0) {
                // 遍历所有序号，提取数字部分并比较
                markList.forEach(function (item){
                    var lineNo = item.order_base_line_no.toString();
                    var parts = lineNo.split('-');
                    // 因为已确认-后面是数字，直接取最后一段转换为整数
                    var currentIndex = parseInt(parts[parts.length - 1], 10);
                    // 更新最大序号
                    if (currentIndex > maxIndex) {
                        maxIndex = currentIndex;
                    }
                })
                // 生成新序号（最大序号+1，补零到5位）
                var newIndex = maxIndex + 1;
                lineMap.put("order_base_line_no", order_base_no + '-' + common.PrefixInteger(newIndex, 5));
            } else {
                // 无记录时从00001开始
                lineMap.put("order_base_line_no", order_base_no + "-00001");
            }
            lineMap.put("order_base_id",ob.id);//基础订单关系
            lineMap.put("shipping_advice_id",aux.sale_notices_id);//发货通知id关系
            lineMap.put("shipping_advice_no",adviceDate.shipping_advice_no);//发货通知单号
            lineMap.put("shipping_advice_line_id",aux.id);//发货通知行id
            lineMap.put("shipping_advice_line_no",aux.order_no);//发货通通知行id
            lineMap.put("inco_term",adviceDate.incoterm);//贸易条款
            lineMap.put("srm_shipment_no",row.shipment_no);//TMS车次号
            lineMap.put("srm_box_no",row.box_code);//虚拟箱号
            lineMap.put("pallet_number",aux.pallet_number);//托盘号
            lineMap.put("batch_no",aux.batch_no);//批次号
            lineMap.put("site_no",aux.site_no);//地块
            lineMap.put("supplier",aux.supplier);//供应商
            lineMap.put("initial_supplier",aux.initial_supplier);//原始供应商
            lineMap.put("initial_supplier_id",aux.initial_supplier_id);//原始供应商ID
            lineMap.put("initial_supplier_code",aux.initial_supplier_code);//原始供应商代码
            lineMap.put("initial_address_id",aux.initial_address_id);//原始提货地址ID
            lineMap.put("initial_address_name",aux.initial_address_name);//原始提货地址NAME
            lineMap.put("source_location_id",aux.source_location_id);//提货地id
            lineMap.put("source_location_name",aux.source_location_name);//提货地名称
            lineMap.put("source_destination",aux.source_destination);//提货地详细地址
            lineMap.put("dest_location_id",aux.dest_location_id);//收货地址
            lineMap.put("dest_location_name",aux.dest_location_name);
            lineMap.put("dest_location_detail",aux.dest_location_description);
            lineMap.put("package_type",aux.package_type);//包装类型
            lineMap.put("pallets",1);//总托数1
            lineMap.put("volume_per_pallet",aux.volume_per_pallet);//单个体积
            lineMap.put("weight_per_pallet",aux.total_weight);//单个重量
            lineMap.put("total_weight",aux.total_weight);//总毛重
            lineMap.put("unit_length",aux.length);//长
            lineMap.put("unit_width",aux.width);//宽
            lineMap.put("unit_height",aux.height);//高
            lineMap.put("plastic_packaging_material",aux.plastic_packaging_material);//塑料包材含量
            lineMap.put("execute_bu","TBU");//默认bu
            lineMap.put("project_code",aux.project_code);//项目编码
            lineMap.put("project_name",aux.project_name);//项目名称
            lineMap.put("customer_id",aux.customer_id);//客户
            lineMap.put("customer_name",aux.customer_name);//客户名称
            lineMap.put("equipment",aux.equipment);//箱型车型
            lineMap.put("equipment_id",aux.equipment_id);
            lineMap.put("sales_route",aux.sales_route);//销售路径
            lineMap.put("new_ac_set",aux.new_ac_set);//账套
            lineMap.put("ac_set",aux.new_ac_set);//结算公司
            lineMap.put("packing_list_no",aux.packing_list_no);//装箱单号
            lineMap.put("qty",aux.qty);//数量
            lineMap.put("specification",aux.specification);//规格
            lineMap.put("pi_no",aux.pi_number);//合同号--同步到明细
            lineMap.put("net_weight",aux.net_weight);//净重

            $.queryService.insert("tm_order_base_line", lineMap);
            totleWeight += aux.total_weight;
            totleVolume += aux.volume_per_pallet;
            equipmentN= aux.equipment;//车型箱型
            equipmentId= aux.equipment_id;
            newAcSet = aux.new_ac_set;
            length++;
            //更新发放状态
            $.queryService.createUpdate("tm_srm_packing").set("grant_status", "已发放").eq("id", aux.id).update();
            //===查询托盘对应的料号====
            var itemList =$.queryService.select("tm_srm_packing_line").eq("pack_information_id", aux.id).findAll();
            itemList.forEach(function(itm){
                var itemMap =common.hashMap();
                itm.put("id",null)
                itm.put("order_base_line_id",lineMap.id);//order_base_line的id
                itm.put("order_base_id",ob.id);//基础订单id
                itm.put("order_base_no",order_base_no);//基础订单号
                itemMap.putAll(itm)
                $.queryService.insert("tm_order_base_item", itemMap);
            });
            sourceLocationId=aux.source_location_id;
            upMap.put("source_location_id",aux.source_location_id);//始发地，随机一个托盘
            upMap.put("source_location_name",aux.source_location_name);//始发地名称

        });
        countQty+=dataList.size();
        //更新车次表发放状态
        $.queryService.createUpdate("tm_srm_shipment").set("grant_status", "已发放").eq("id", row.id).update();
    });

    upMap.put("weight_per_pallet",dataList.size()>0?dataList.get(0).total_weight:null);//单托重量
    upMap.put("volume_per_pallet",dataList.size()>0?dataList.get(0).volume_per_pallet:null);//单托体积
    upMap.put("pallets",countQty);//托数
    upMap.put("total_count",countQty);//数量
    upMap.put("total_weight",totleWeight);//总重量
    upMap.put("total_volume",totleVolume);//总体积
    upMap.put("new_ac_set",newAcSet);//账套
    //查询供对应地址的供应商

    var lcoationL =$.queryService.select("md_transportation_query").eq("id", sourceLocationId).findAll("cyz__id","cyz__name","cyz__full_name");
    //取提货地址上对应的供应商
    upMap.put("supplier_id",lcoationL.size()==0?"":lcoationL.get(0).cyz__id);
    upMap.put("supplier_name",lcoationL.size()==0?"":lcoationL.get(0).cyz__name);//产品供应商
    upMap.put("supplier_full_name",lcoationL.size()==0?"":lcoationL.get(0).cyz__full_name);//产品供应商全称
    if(rows[0].equipment=="" && rows[0].equipment==null){
        upMap.put("equipment_id",equipmentId);//车型/箱型
        upMap.put("equipment",equipmentN);
    }
    if(ob.status=='released'){
        //基础订单如果为全部发放更新为部分发放
        upMap.put("status","partial_released");
    }
    //更新订单
    $.queryService.createUpdate("tm_order_base").set(upMap).eq("id", ob.id).update();
    //返回信息
    response.code = "none";
    response.message ='添加成功'
}

/*车次信息-自提车辆信息导入打开panel*/
actions.tm_srm_shipment_zt_open = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logger.info("===勾选的rows为"+common.toJson(rows))
    if (rows.length>1){
        rows[0].driver_name=""
        rows[0].driver_tel=""
        rows[0].container_no=""
        rows[0].seal_no=""
        rows[0].truck_no=""
    }
    rows[0].carrier="自提承运商"
    rows[0].carrier_id=$.queryService.select("md_carrier_query").eq("name","自提承运商").find().id;
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'BatchUpdateZtTruckPanel',
        'value': rows[0]
    })
    response.appendData(common.arrayList({
        'rawEventName': 'BatchUpdateZtTruckPanel.showDialog',
        'rawEventData': 'data'
    }))
}
//车次信息-自提车辆信息导入确认
actions.tmBatchUpdateZtTruckPanelSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows=aux.rows
    var BatchUpdateZtTruckPanel=aux.BatchUpdateZtTruckPanel

    logger.info("=======填写信息为========" + common.toJson(BatchUpdateZtTruckPanel));
    logger.info("=======rows========" + common.toJson(rows));
    var srm_shipment_id_list=common.arrayList()
    rows.forEach(function (row){
        srm_shipment_id_list.add(row.id)
    })
    var update_map=common.hashMap(
        "carrier",BatchUpdateZtTruckPanel.carrier,
        "carrier_id",BatchUpdateZtTruckPanel.carrier_id,
        "truck_no",BatchUpdateZtTruckPanel.truck_no,
        "driver_name",BatchUpdateZtTruckPanel.driver_name,
        "driver_tel",BatchUpdateZtTruckPanel.driver_tel,
        "container_no",BatchUpdateZtTruckPanel.container_no,
        "seal_no",BatchUpdateZtTruckPanel.seal_no
    )
    var update= $.queryService.createUpdate("tm_srm_shipment").in("id", srm_shipment_id_list)
    logger.info("=======srm_shipment_id_list========" + srm_shipment_id_list);
    for (var key in update_map) {
        if (srm_shipment_id_list.size() > 1) {
            if (!common.isNullOrEmpty(update_map[key])) {
                update.set(key,update_map[key]);
            }
        }else {
            update.set(key,update_map[key]);
        }
    }
    update.update()
    response.message=$.getProject().getMessageSourceAccessor().getMessage("response.tmBatchUpdateNewAcSetPanelSubmit.success");
}

//发货通知车次-自提车辆登记导入
actions.srm_shipment_exw_truck_query_import = function($,namespace, request, response) {
    var rows = request.body.selectedRows
    if (common.isNullOrEmpty(rows)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.scp_exw_truck_query_import.import_no_data");
    }
    for (var i = 0; i < rows.length; i++) {
        var header = rows[i].header;
        logger.info("导入的数据为"+common.toJson(header))
        common.creat_driver_vehicle_import_for_srm_shipment($, header)
        $.queryService.createUpdate("tm_srm_shipment").eq("shipment_no",header.shipment_no)
            .set("carrier",header.carrier)
            .set("truck_no",header.truck_no)
            .set("driver_name",header.driver_name)
            .set("driver_tel",header.driver_tel)
            .set("container_no",header.container_no)
            .set("seal_no",header.seal_no)
            .update()
    }
    response.code = 'none';
    response.message = "导入成功"
}
//校验车辆司机基础数据公共方法
common.creat_driver_vehicle_import_for_srm_shipment=function ($, header) {
    var truckList =common.arrayList();
    var driverList =common.arrayList();
    header.carrier=='自提承运商'
    if(common.isNullOrEmpty(header.carrier) || header.carrier=="自提承运商"){
        var carrierC = $.queryService.select("md_carrier_query").eq("name","自提承运商").findAll("id");
        if(carrierC.size()==0){
            var carrierMap = common.hashMap();
            carrierMap.put("code","自提承运商");//车牌
            carrierMap.put("name","自提承运商");
            carrierMap.put("type","carrier");
            carrierMap.put("cmbu","1");
            carrierMap.put("tbu","1");
            carrierMap.put("mmbu","1");
            carrierMap.put("esbu","1");
            carrierMap.put("is_active","1");
            carrierMap.put("data_source","TMS");
            $.queryService.insert("md_party", carrierMap);
            header.carrier="自提承运商";
            header.carrier_id=carrierMap.id
        }else{
            header.carrier="自提承运商";
            header.carrier_id=carrierC[0].id
        }
    }
    //查询车辆信息是否存在
    var truckCount = $.queryService.select("md_vehicle_query").eq("code",header.truck_no).count();
    if(truckCount==0){
        var truckMap = common.hashMap();
        truckMap.put("code",header.truck_no);//车牌
        truckMap.put("name",header.truck_no);
        truckMap.put("party_id",header.carrier_id);
        truckMap.put("party_name",header.carrier);
        truckMap.put("cmbu","1");
        truckMap.put("tbu","1");
        truckMap.put("mmbu","1");
        truckMap.put("esbu","1");
        truckMap.put("is_active","1");
        truckMap.put("data_source","TMS");
        truckList.add(truckMap)
    }

    var driverCount = $.queryService.select("md_driver_query").eq("tel",header.driver_tel).eq("party_name",header.carrier).count();
    if(driverCount==0){
        var driverMap = common.hashMap();
        driverMap.put("name",header.driver_name);//司机名称
        driverMap.put("party_id",header.carrier_id);
        driverMap.put("party_name",header.carrier);
        driverMap.put("tel",header.driver_tel);//车牌
        driverMap.put("cmbu","1");
        driverMap.put("tbu","1");
        driverMap.put("mmbu","1");
        driverMap.put("esbu","1");
        driverMap.put("type","driver");
        driverMap.put("is_active","1");//
        driverMap.put("data_source","TMS");
        driverList.add(driverMap);
    }
    logger.info("truckList==="+truckList.size())
    if(truckList.size()>0){
        $.queryService.batchInsert('md_facility', truckList);//车辆
    }
    if(driverList.size()>0){
        $.queryService.batchInsert('md_player', driverList);//司机
    }
}
/*唛头同步wms*/
actions.shipping_mark_sync_to_wms = function($, namespace, request, response) {
    var rows = request.body.selectedRows;
    var linesData = request.body.aux.linesData;
    if(!common.isNullOrEmpty(linesData) && linesData.length>0){
        //没有全选则把明细挂到头上面
        var sale_notice_id_list=common.arrayList()
        var box_code_list=common.arrayList()
        linesData.forEach(function (line_item){
            sale_notice_id_list.add(line_item.sale_notices_id)
            if(!common.isNullOrEmpty(line_item.st__box_code)){
                box_code_list.add(line_item.st__box_code)
            }
        })
        if(box_code_list.size()>0){
            $.queryService.createUpdate("tm_srm_packing_join_line").in("sale_notices_id",sale_notice_id_list).in("st__box_code",box_code_list).eq("wms_shipping_mark","2").set("wms_shipping_mark","0").update();
        }
    }
    common.shipping_mark_send_to_wms_common($,rows,linesData)
    //返回信息
    response.code = "none";
    response.message ='同步成功'
}

/*唛头取消同步wms*/
actions.shipping_mark_sync_to_wms_cancel = function($, namespace, request, response) {
    var rows = request.body.selectedRows;
    var linesData = request.body.aux.linesData;
    if(!common.isNullOrEmpty(linesData) && linesData.length>0){
        var sale_notice_id_list=common.arrayList()
        var box_code_list=common.arrayList()
        linesData.forEach(function (line_item){
            sale_notice_id_list.add(line_item.sale_notices_id)
            if(!common.isNullOrEmpty(line_item.st__box_code)){
                box_code_list.add(line_item.st__box_code)
            }
        })
        if(box_code_list.size()>0){
            $.queryService.createUpdate("tm_srm_packing_join_line").in("sale_notices_id",sale_notice_id_list).in("st__box_code",box_code_list).eq("wms_shipping_mark","1").set("wms_shipping_mark","2").update();
        }
    }else{
        var sale_id_list=common.arrayList()
        rows.forEach(function (row){
            sale_id_list.add(row.id)
        })
        $.queryService.createUpdate("tm_srm_packing").in("sale_notices_id",sale_id_list).eq("wms_shipping_mark","1").set("wms_shipping_mark","2").update();

    }
    common.shipping_mark_send_to_wms_common($,rows,linesData)
    //返回信息
    response.code = "none";
    response.message ='同步成功'
}
