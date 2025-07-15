function logmsg(msg){
    common.getLogger("********bpm_interface.js********").info(msg);
}
/**
 *bpm发货通知同步
 * *
 * */
actions.bpm_shipping_advice_interface = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    logmsg("-----------jsonData---------"+ jsonData)
    var datas = JSON.parse(jsonData);
    var item = datas.data;
    var lines = datas.data.detailInfo;
    var message;
    var code;
    try{
        var shipping_advice_no=datas.data.bpmId;
        var bpm_shipping_advice_list = $.queryService.select("tm_bpm_shipping_advice").eq("shipping_advice_no", item.bpmId).findAll()
        if (bpm_shipping_advice_list.length >0) {
            throw '发货通知号为'+ shipping_advice_no +'数据已存在';
            code = "400";
        }
    logmsg("----------shipping_advice_no---------"+ shipping_advice_no);
        // 校验参数
        common.check_bpm_shipping_advice_params($,item)
    var bpm_shipping_advice_map = create_bpm_shipping_advice_head($, item);
        logmsg("=========头数据=========" + bpm_shipping_advice_map);
        var bpm_shipping_advice_line_list=create_bpm_shipping_advice_lines($,lines,shipping_advice_no)
        logmsg("=========明细数据=========" + common.toJson(bpm_shipping_advice_line_list));
        var ctr=0
        var total_power=0
        var total_weight=0
        var total_pallets=0
        var total_number=0
        var total_volume=0
        for(var i=0;i<bpm_shipping_advice_line_list.length;i++){
            total_power+=parseInt(bpm_shipping_advice_line_list[i].power)
            ctr+=parseInt(bpm_shipping_advice_line_list[i].ctr)
            total_number+=parseInt(bpm_shipping_advice_line_list[i].qty)
            total_weight+=parseInt(bpm_shipping_advice_line_list[i].gross_weight)
            total_pallets+=parseInt(bpm_shipping_advice_line_list[i].pallets)
            total_volume+=parseInt(bpm_shipping_advice_line_list[i].volume)
        }
        bpm_shipping_advice_map.ctr=ctr
        bpm_shipping_advice_map.total_power=total_power
        bpm_shipping_advice_map.total_number=total_number
        bpm_shipping_advice_map.total_weight=total_weight
        bpm_shipping_advice_map.total_pallets=total_pallets
        bpm_shipping_advice_map.total_volume=total_volume

        // 根据操作类型进行新增或修改操作
        logmsg("===syncIdentifier===" +item.syncIdentifier)
        if (item.syncIdentifier=='I') {
            logmsg("===新增数据===")

                $.queryService.insert("tm_bpm_shipping_advice", bpm_shipping_advice_map);
                $.queryService.batchInsert("tm_bpm_shipping_advice_line", bpm_shipping_advice_line_list);
                code = "200";
                message = "新增成功";
        }

            response.code = code;
            response.message = message;

    }catch (e) {
        // 异常处理
        response.code ="400";
        response.message = e;
    }


    // 插入接口日志
    common.insertInterfaceLogCommon ($,"tm_bpm_interface_log","bpm_shipping_advice","BPM发货通知同步",jsonData,response,"BPM")

}
//创建bpm发货通知头map
function create_bpm_shipping_advice_head($,item) {
        // 创建物料映射对象
    var bpm_shipping_advice_map  = common.hashMap();
        // 填充物料数据
        bpm_shipping_advice_map.put('syncIdentifier',item.syncIdentifier);//同步标识
        bpm_shipping_advice_map.put('data_source',"BPM");//数据来源
        bpm_shipping_advice_map.put('bpm_shipping_advice_id',item.bpmId);//BPM ID
        bpm_shipping_advice_map.put('shipping_advice_no',item.bpmId);
        bpm_shipping_advice_map.put('execute_bu',item.executeBu);//BU
        bpm_shipping_advice_map.put('order_type',item.orderType);//订单类型
        bpm_shipping_advice_map.put('business_type',item.businessType);//业务类型
        bpm_shipping_advice_map.put('channel',item.channel);//销售类型
        bpm_shipping_advice_map.put('sales_area',item.salesArea);//销售区域
        bpm_shipping_advice_map.put('applicant',item.applicant);//申请人
        bpm_shipping_advice_map.put('applicant_name',item.applicantName);//申请人名
        bpm_shipping_advice_map.put('rr_quarter',item.rrQuarter);//销售季度
        bpm_shipping_advice_map.put('log_work_group',item.logWorkGroup);//物流工作组
        bpm_shipping_advice_map.put('remark',item.remark);//备注
        bpm_shipping_advice_map.put('business_entity',item.businessEntity);//业务实体
        bpm_shipping_advice_map.put('region',common.isNullOrEmpty(item.region)?null:item.region);//实际发货区域
        bpm_shipping_advice_map.put('attribute1',item.attribute1);//
        bpm_shipping_advice_map.put('attribute2',item.attribute2);
        bpm_shipping_advice_map.put('attribute3',item.attribute3);
        //新增
        bpm_shipping_advice_map.put('logistics_approver',common.isNullOrEmpty(item.logisticsApprover)?null:item.logisticsApprover);
        bpm_shipping_advice_map.put('applicant_department',common.isNullOrEmpty(item.applicantDepartment)?null:item.applicantDepartment);
    return bpm_shipping_advice_map
}
//创建bpm发货通知明细map
function create_bpm_shipping_advice_lines($,lines,shipping_advice_no) {
    var list=common.arrayList()
    lines.forEach(function (line) {
        var map=common.hashMap()
        // map.put("line_syncIdentifier",line.lineSyncIdentifier)//同步标识
        map.put("shipping_advice_no",shipping_advice_no)
        map.put("product_code",line.product)//料号
        map.put("product_name",line.productName)//货物名称
        map.put("description",line.description)//货物描述
        map.put("power",common.isNullOrEmpty(line.power)?0:line.power)//功率
        map.put("lot_no",line.lotNo)//柜号
        map.put("qty",common.isNullOrEmpty(line.qty)?0:line.qty)//数量
        map.put("unreleased_qty",common.isNullOrEmpty(line.qty)?0:line.qty)//未发放数量
        map.put("pallets",common.isNullOrEmpty(line.pallets)?0:line.pallets)//托盘数
        map.put("qty_per_pallet",common.isNullOrEmpty(line.qtyPerPallet)?0:line.qtyPerPallet)//单托片数（玻璃等）
        map.put("ctr",common.isNullOrEmpty(line.ctr)?0:line.ctr)//ctr
        map.put("vehicle_transfer_volume",line.vehicleTransferVolume)//整车调拨量（玻璃参考）
        map.put("length",line.length)//长度
        map.put("width",line.width)//宽度
        map.put("height",line.height)//高度
        map.put("volume",common.isNullOrEmpty(line.volume)?0:line.volume)//体积
        map.put("gross_weight",common.isNullOrEmpty(line.sw)?0:line.sw)//毛重
        map.put("delivery_time",common.isNullOrEmpty(line.deliveryTime)?null:common.parseDateTime(line.deliveryTime,"yyyy-MM-dd HH:mm:ss"))//货好时间
        map.put("cost_center",line.costCenter)//成本中心
        map.put("ac_set",line.acSet)//账套
        map.put("budget_number",line.budgetNumber)//预算号
        map.put("transport_mode",line.transportMode=='海运'?'2':(line.transportMode=='空运'?'3':(line.transportMode=='陆运'?'1':line.transportMode)))//运输方式
        map.put("inco_term",line.incoTerm)//贸易条款
        map.put("terminal_customer",line.terminalCustomer)//终端客户
        map.put("customer_pi_umber",line.customerPiNumber)//PI号
        map.put("out_so",line.outSo)//外部SO
        map.put("out_so_line_no",line.outSoLineNo)//外部SO行
        map.put("so",line.so)//内部SO
        map.put("so_line_no",line.soLineNo)//内部SO行
        map.put("sales_path",line.salesPath)//交易路径
        map.put("source_location_name",line.sourceLocationName)//提货地名称
        map.put("source_location_postal_code",line.sourceLocationPostalCode)//提货地邮编
        map.put("source_location_province",line.sourceLocationProvince)//提货地省
        map.put("source_location_city",line.sourceLocationCity)//提货地市
        map.put("source_location_district",line.sourceLocationDistrict)//提货地区/县
        map.put("source_location_detail",line.sourceLocationDetail)//提货地详细地址
        map.put("source_location_contact",line.sourceLocationContact)//提货联系人姓名
        map.put("source_location_contact_phone",line.sourceLocationContactPhone)//提货联系人电话
        map.put("port_of_dest_location_name",line.portOfDestLocationName)//目的港
        map.put("dest_location_name",line.destLocationName)//送货地名称
        map.put("dest_location_postal_code",line.destLocationPostalCode)//送货地邮编
        map.put("dest_location_province",line.destLocationProvince)//送货地省
        map.put("dest_location_city",line.destLocationCity)//送货地市
        map.put("dest_location_district",line.destLocationDistrict)//送货地区/县
        map.put("dest_location_detail",line.destLocationDetail)//详细地址
        map.put("dest_location_contact",line.destLocationContact)//送货联系人姓名
        map.put("dest_location_contact_phone",line.destLocationContactPhone)//送货联系人电话
        map.put("required_delivery_date",common.isNullOrEmpty(line.requiredDeliveryDate)?null:common.parseDateTime(line.requiredDeliveryDate,"yyyy-MM-dd HH:mm:ss"))//要求交货日期
        map.put("package",line.pack)//大小包装
        map.put("cargo_value",line.usd)//货值
        map.put("is_free",line.isFree)//是否免费
        map.put("is_breakable",line.isBreakable)//是否易碎
        map.put("is_tackable",line.isStackable)//是否可堆叠
        map.put("is_carpooling",line.isCarpooling)//是否可拼车
        map.put("is_highspeed",line.isHighspeed)//是否全程高速
        map.put("pcs_source",line.pcsSource)//片源
        map.put("color",line.color)//COLOR
        map.put("max_model",line.maxModel)//最大车型
        map.put("packing_requirement",line.packingRequirement)//包装要求
        map.put("other_requirements",line.otherRequirements)//其他要求
        list.add(map)
        //调用公共方法生成运输地点
        common.bpm_insert_location($, line);
    })
    return list
}
//bpm发货通知基础数据校验
common.check_bpm_shipping_advice_params=function($,item){
    var execute_bu=item.executeBu
    if (common.isNullOrEmpty(item.syncIdentifier)){
        throw '同步标识不能为空;'
    }
    if (common.isNullOrEmpty(item.bpmId)){
        throw '发货通知单号不能为空;'
    }
    if (common.isNullOrEmpty(item.executeBu)){
        throw 'BU不能为空;'
    }
    if (common.isNullOrEmpty(item.orderType)){
        throw '订单类型不能为空;'
    }if (common.isNullOrEmpty(item.businessType)){
        throw '业务类型不能为空;'
    }
    if (common.isNullOrEmpty(item.channel)){
        if(execute_bu=='CMBU'){
            throw '销售类型不能为空;'
        }
    }
    if (common.isNullOrEmpty(item.salesArea)){
        if(execute_bu!='ESBU'){
            throw '销售区域不能为空;'
        }
    }
    if (common.isNullOrEmpty(item.region)){
        if( (execute_bu=='CMBU' || execute_bu=='TBU') && item.orderType.indexOf("国际")>=0){
            throw '实际发货区域不能为空;'
        }
    }
    if (common.isNullOrEmpty(item.logisticsApprover)){
        if(execute_bu!='ESBU'){
            throw '物流审批人不能为空;'
        }
    }
    if (common.isNullOrEmpty(item.applicantDepartment)){
        if(execute_bu=='CMBU' || execute_bu=='MMBU' || (execute_bu=='TBU' && item.orderType.indexOf("国际")>=0)){
            throw '申请人部门不能为空;'
        }
    }
    if (common.isNullOrEmpty(item.applicantName)){
        throw '申请人不能为空;'
    }
    if (common.isNullOrEmpty(item.businessEntity)){
        if(execute_bu=='CMBU' || execute_bu=='MMBU' || (execute_bu=='TBU' && item.orderType.indexOf("国内")>=0)){
            throw '业务实体不能为空;'
        }
    }
    if (common.isNullOrEmpty(item.logWorkGroup)){
        if(execute_bu!='TBU'){
            throw '物流工作组不能为空;'
        }
    }
    var lines = item.detailInfo;
    logmsg("=====lines======"+ lines)
    /*lines.forEach(function (line){
        if (common.isNullOrEmpty(line.product)){
            if(execute_bu=='MMBU' || (execute_bu=='CMBU' && item.orderType.indexOf("国际")>=0)){
                throw '料号不能为空;'
            }
        }else if(common.isNullOrEmpty(line.productName)){
            throw '货物名称不能为空;'
        }else if(common.isNullOrEmpty(line.description)){
            if(execute_bu=='ESBU' || (execute_bu=='TBU' && item.orderType.indexOf("国际")>=0)){
                throw '货物描述不能为空;'
            }
        }else if(common.isNullOrEmpty(line.qty)){
            throw '数量不能为空;'
        }else if(common.isNullOrEmpty(line.pallets)){
            if((execute_bu=='CMBU' && item.orderType.indexOf("国内")>=0) || execute_bu=='ESBU' || execute_bu=='MMBU'){
                throw '托盘数不能为空;'
            }
        }else if(common.isNullOrEmpty(line.length)){
            if(!(execute_bu=='TBU' && item.orderType.indexOf("国内")>=0)){
                throw '长度不能为空;'
            }
        }else if(common.isNullOrEmpty(line.width)){
            if(!(execute_bu=='TBU' && item.orderType.indexOf("国内")>=0)){
                throw '宽度不能为空;'
            }
        }else if(common.isNullOrEmpty(line.height)){
            if(!(execute_bu=='TBU' && item.orderType.indexOf("国内")>=0)){
                throw '高度不能为空;'
            }
        }else if(common.isNullOrEmpty(line.volume)){
            if(execute_bu=='ESBU' || execute_bu=='MMBU' || (execute_bu=='CMBU' && item.orderType.indexOf("国际")>=0 )){
                throw '体积不能为空;'
            }
        }else if(common.isNullOrEmpty(line.gross_weight)){
            if(!(execute_bu=='MMBU' || (execute_bu=='TBU' && item.orderType.indexOf("国际")>=0 )))
            throw '毛重不能为空;'
        }else if(common.isNullOrEmpty(line.deliveryTime)){
            throw '货好时间不能为空;'
        }else if(common.isNullOrEmpty(line.costCenter)){
            throw '成本中心不能为空;'
        }else if(common.isNullOrEmpty(line.acSet)){
            if(execute_bu!='ESBU'){
                throw '账套不能为空;'
            }
        }else if(common.isNullOrEmpty(line.budgetNumber)){
            if(execute_bu=='TBU'){
                throw '账套不能为空;'
            }
        }else if(common.isNullOrEmpty(line.transportMode)){
            throw '运输方式不能为空;'
        }else if(common.isNullOrEmpty(line.incoTerm)){
            if((execute_bu=='CMBU' || execute_bu=='TBU') && item.orderType.indexOf("国际")>=0 ){
                throw '贸易条款不能为空;'
            }
        }else if(common.isNullOrEmpty(line.sourceLocationProvince)){
            if(execute_bu=='CMBU' || execute_bu=='MMBU'){
                throw '提货地省份不能为空;'
            }
        }else if(common.isNullOrEmpty(line.sourceLocationCity)){
            if(execute_bu=='CMBU' || execute_bu=='MMBU'){
                throw '提货地城市不能为空;'
            }
        }else if(common.isNullOrEmpty(line.sourceLocationDistrict)){
            if((execute_bu=='CMBU' && item.orderType.indexOf("国际")>=0) || execute_bu=='MMBU'){
                throw '提货地区县不能为空;'
            }
        }else if(common.isNullOrEmpty(line.sourceLocationDetail)){
            if(!(execute_bu=='TBU' && item.orderType.indexOf("国际")>=0 )){
                throw '提货地详细地址不能为空;'
            }
        }else if(common.isNullOrEmpty(line.sourceLocationContact)){
            if(!(execute_bu=='TBU' && item.orderType.indexOf("国际")>=0 )){
                throw '提货地联系人姓名不能为空;'
            }
        }else if(common.isNullOrEmpty(line.sourceLocationContactPhone)){
            if(!(execute_bu=='TBU' && item.orderType.indexOf("国际")>=0 )){
                throw '提货地联系人电话不能为空;'
            }
        }else if(common.isNullOrEmpty(line.sourceLocationContactPhone)){
            if(!(execute_bu=='TBU' && item.orderType.indexOf("国际")>=0 )){
                throw '提货地联系人电话不能为空;'
            }
        }else if(common.isNullOrEmpty(line.destLocationProvince)){
            if(execute_bu=='CMBU' && item.orderType.indexOf("国内")>=0){
                throw '送货地省份不能为空;'
            }
        }else if(common.isNullOrEmpty(line.destLocationCity)){
            if((execute_bu=='CMBU' && item.orderType.indexOf("国内")>=0) || execute_bu=='MMBU'){
                throw '送货地城市不能为空;'
            }
        }else if(common.isNullOrEmpty(line.destLocationDistrict)){
            if(execute_bu=='MMBU'){
                throw '送货地区县不能为空;'
            }
        }else if(common.isNullOrEmpty(line.destLocationDetail)){
            if(!(execute_bu=='CMBU' && item.orderType.indexOf("国际")>=0)){
                throw '送货地区县不能为空;'
            }
        }else if(common.isNullOrEmpty(line.destLocationContact)){
            if(!(execute_bu=='CMBU' && item.orderType.indexOf("国际")>=0)){
                throw '送货地联系人不能为空;'
            }
        }else if(common.isNullOrEmpty(line.destLocationContactPhone)){
            if(!(execute_bu=='CMBU' && item.orderType.indexOf("国际")>=0)){
                throw '送货地联系人电话不能为空;'
            }
        }else if(common.isNullOrEmpty(line.requiredDeliveryDate)){
            if(!(execute_bu=='CMBU')){
                throw '要求交货日期不能为空;'
            }
        }else if(common.isNullOrEmpty(line.usd)){
            if((execute_bu=='CMBU' && item.orderType.indexOf("国际")>=0) || execute_bu=='MMBU'){
                throw '货值不能为空;'
            }
        }else if(common.isNullOrEmpty(line.isFree)){
            if((execute_bu=='TBU' && item.orderType.indexOf("国际")>=0)){
                throw '是否免费不能为空;'
            }
        }else if(common.isNullOrEmpty(line.isBreakable)){
            if(execute_bu=='TBU'){
                throw '是否易碎不能为空;'
            }
        }else if(common.isNullOrEmpty(line.isStackable)){
            if(execute_bu=='TBU' || (execute_bu=='CMBU' && item.orderType.indexOf("国内")>=0)){
                throw '是否可堆叠不能为空;'
            }
        }else if(common.isNullOrEmpty(line.isCarpooling)){
            if(execute_bu=='TBU' || (execute_bu=='CMBU' && item.orderType.indexOf("国内")>=0)){
                throw '是否可拼车不能为空;'
            }
        }else if(common.isNullOrEmpty(line.isHighspeed)){
            if(execute_bu=='CMBU' && item.orderType.indexOf("国内")>=0){
                throw '是否全程高速不能为空;'
            }
        }
    })*/
}


//根据送货地或详细地址
common.bpm_insert_location=function($, line){
    //判断始发地是否为空
    if(!common.isNullOrEmpty(line.sourceLocationDetail)){
        var orgLoc=$.queryService.select("md_location").eq("description",line.sourceLocationDetail).findAll("id")
       if(orgLoc.size()==0){
         var locationCodeOrg = $.businessNumberService.generateByCode("location_code");
         var locationNameOrg=(common.isNullOrEmpty(line.sourceLocationCity)?"":line.sourceLocationCity+"_")+(common.isNullOrEmpty(line.sourceLocationContact)?"":line.sourceLocationContact+"_")+locationCodeOrg

            var orgMap=common.hashMap()
            //构造插入map
            orgMap.put("code",locationCodeOrg);
            orgMap.put("name",locationNameOrg);
            orgMap.put("full_name",locationNameOrg);
            orgMap.put('data_source',"BPM");//数据来源
            orgMap.put("type","transportation");
            orgMap.put("is_active",'1');
            orgMap.put("cmbu",'1');
            orgMap.put("tbu",'1');
            orgMap.put("mmbu",'1');
            orgMap.put("esbu",'1');
           // orgMap.put("country",provinceCityDataMap.country);
            orgMap.put("province",line.sourceLocationProvince);//提货地省
            orgMap.put("city",line.sourceLocationCity);//提货地市
            orgMap.put("district",line.sourceLocationDistrict);//提货地区/县
            orgMap.put("description",line.sourceLocationDetail);//详细地址
          $.queryService.insert("md_location",orgMap);
           
          if(!common.isNullOrEmpty(line.sourceLocationContactPhone)){
            var contactMap = common.hashMap();
            var contact_code = $.businessNumberService.generateByCode("contact_code");
              contactMap.put("location_id",orgMap.id);
              contactMap.put("type","location_contact");
              contactMap.put('data_source',"BPM");//数据来源
              contactMap.put("code",contact_code);
              contactMap.put("name",line.sourceLocationContact);
              contactMap.put("phone",line.sourceLocationContactPhone);
              contactMap.put("is_active",'1');
              contactMap.put("cmbu",'1');
              contactMap.put("tbu",'1');
              contactMap.put("mmbu",'1');
              contactMap.put("esbu",'1');
              $.queryService.insert("md_contact",contactMap);
          }
       }     
    }

    //判断目的地是否为空
    if(!common.isNullOrEmpty(line.destLocationDetail)){
        var destLoc=$.queryService.select("md_location").eq("description",line.destLocationDetail).findAll("id");
        if(destLoc.size()==0){
            var locationCodeDest = $.businessNumberService.generateByCode("location_code");
            var locationNameDest=(common.isNullOrEmpty(line.destLocationCity)?"":line.destLocationCity+"_")+(common.isNullOrEmpty(line.destLocationContact)?"":line.destLocationContact+"_")+locationCodeDest
            var destMap=common.hashMap()
            //构造插入map
            destMap.put("code",locationCodeDest);
            destMap.put("name",locationNameDest);
            destMap.put("full_name",locationNameDest);
            destMap.put('data_source',"BPM");//数据来源
            destMap.put("type","transportation");
            destMap.put("is_active",'1');
            destMap.put("cmbu",'1');
            destMap.put("tbu",'1');
            destMap.put("mmbu",'1');
            destMap.put("esbu",'1');
            //destMap.put("country",provinceCityDataMap.country);
            destMap.put("province",line.destLocationProvince);//送货地省
            destMap.put("city",line.destLocationCity);//送货地市
            destMap.put("district",line.destLocationDistrict);//送货地区/县
            destMap.put("description",line.destLocationDetail);//送货详细地址
          $.queryService.insert("md_location",destMap);
           

          if(!common.isNullOrEmpty(line.destLocationContactPhone)){
            var contactMap = common.hashMap();
            var contact_code = $.businessNumberService.generateByCode("contact_code");
              contactMap.put("location_id",destMap.id);
              contactMap.put("type","location_contact");
              contactMap.put('data_source',"BPM");//数据来源
              contactMap.put("code",contact_code);
              contactMap.put("name",line.destLocationContact);
              contactMap.put("phone",line.destLocationContactPhone);
              contactMap.put("is_active",'1');
              contactMap.put("cmbu",'1');
              contactMap.put("tbu",'1');
              contactMap.put("mmbu",'1');
              contactMap.put("esbu",'1');
              $.queryService.insert("md_contact",contactMap);
          }
       } 
    }
}