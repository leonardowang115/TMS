/**
* SRM 基础数据接口
* 描述: 1、TMS->IPAAS->SRM;
        TMS把基础数据仓库、库位、库区、交通港、运输地址、承运商传输给SRM
* @param $  srm_status状态0标识未发送
* @auth hss 20250102
*/
common.srm_all_basic_message = function ($, lcoationList, carrierList) {
    var sendList =common.arrayList();
    $.doInNewTransaction(function (status) {
            if(lcoationList.size()>0){
                lcoationList.forEach(function(loc){
                    loc.put("srm_status","Y");
                    var locMap = common.hashMap();
                    var type,isActive;
                    locMap.put("id",loc.id);//基础id
                    locMap.put("syncIdentifier",loc.srm_status);//同步标识
                    locMap.put("locationXid",loc.code);//代码
                    locMap.put("locationName",loc.name);//名称
                    locMap.put("fullName",loc.full_name);//中文全称
                    locMap.put("englishName",loc.english_name);//英文名称
                    
                    locMap.put("country",loc.country==null?"":loc.country);//国家
                    locMap.put("province",loc.province==null?"":loc.province);//省份
                    locMap.put("city",loc.city==null?"":loc.city);//城市  
                    locMap.put("district",loc.district==null?"":loc.district);//区县
                    locMap.put("description",loc.description==null?"":loc.description);//详细地址
                    
                    //查询联系人
                    var contList =$.queryService.select("md_contact").eq("location_id",loc.id).findAll();
                    locMap.put("contacts",contList.size()==0?"":contList.get(0).name);//联系人
                    locMap.put("tel",contList.size()==0?"":contList.get(0).phone);//电话
                    locMap.put("email",contList.size()==0?"":contList.get(0).email);//邮箱
                    //判断类型
                    if(loc.type =="warehouse"){ type="仓库"; }
                    else if(loc.type =="warehouse_location"){ 
                            type="库位";
                            locMap.put("reservoirCode",loc.warehouse_code);//所属库区
                            locMap.put("reservoirName",loc.warehouse_name);//所属库区
            
                        }else if(loc.type =="warehouse_area"){ 
                        type="库区";
                        locMap.put("warehouseCode",loc.warehouse_code);//所属仓库
                        locMap.put("warehouseName",loc.warehouse_name);//所属仓库名称
            
                    } else if(loc.type =="port"){ 
                        type="交通港";
                        locMap.put("port_type",loc.port_type_label==null?"":loc.port_type_label);//港口类型:陆港、空港、海港
                        locMap.put("route",loc.route==null?"":loc.route);//航线
                        locMap.put("portCode",loc.port_code==null?"":loc.port_code);//港口国际代码(MDM)
                        locMap.put("portElane",loc.elane_port_code==null?"":loc.elane_port_code);//港口国际代码(ELANE)
                    }
                    else if(loc.type =="transportation"){ 
                        type="地址";
                    }
                    //调整传输参数
                    if(loc.is_active=="1"){
                        isActive="Y"
                    }else{
                        isActive="N"  
                    }
                    locMap.put("isActive",isActive);//是否有效
                    locMap.put("type",type);//地址类型
                    sendList.add(locMap);
                })
            }

            if(carrierList.size()>0){
            //查询承运商信息
            carrierList.forEach(function(car){
                car.put("srm_status","Y");
                var isActive;
                var carrMap = common.hashMap();
                    carrMap.put("id",car.id);//基础id
                    carrMap.put("syncIdentifier",car.srm_status);//同步标识
                    carrMap.put("type","承运商");//地址类型
                    carrMap.put("locationXid",car.code);//代码
                    carrMap.put("locationName",car.name);//名称
                    carrMap.put("fullName",car.full_name);//中文全称
                    carrMap.put("englishName",car.english_name);//英文名称
                    if(car.is_active=="1"){
                        isActive="Y"
                    }else{
                        isActive="N"  
                    }
                    carrMap.put("isActive",isActive);//是否有效
                    carrMap.put("country",car.country==null?"":car.country);//国家
                    carrMap.put("province",car.province==null?"":car.province);//省份
                    carrMap.put("city",car.city==null?"":car.city);//城市  
                    carrMap.put("district",car.district==null?"":car.district);//区县
                    carrMap.put("description",car.description==null?"":car.description);//详细地址
                    //查询联系人
                    var contList =$.queryService.select("md_contact").eq("location_id",car.id).findAll();
                    carrMap.put("contacts",contList.size()==0?"":contList.get(0).name);//联系人
                    carrMap.put("tel",contList.size()==0?"":contList.get(0).phone);//电话
                    carrMap.put("email",contList.size()==0?"":contList.get(0).email);//邮箱
                    sendList.add(carrMap); 

            })
        }
     })
     if(sendList.size()==0){
        return;
     }
     var result = $.getSpringBean("AdapterProtocolService").outputs("", "srm_basic_message_interface", sendList); 
    //logger.info("result============="+result)   
    result = JSON.parse(result)
    if(result.success==true){
        result.code=200;
        if(carrierList.size()>0){
           //更新原表状态
           $.queryService.batchUpdate('md_party', carrierList, "srm_status");
        }
        if(lcoationList.size()>0){
            //更新原表状态
            $.queryService.batchUpdate('md_location', lcoationList, "srm_status");
        }
    }
    //调用过公共日志接口方法
    common.insertInterfaceLogCommon ($,"tm_interface_log","srm_basic_message_interface","SRM基础数接口", common.toJson(sendList), result, "SRM")
}


//====定时任务,定时执行传输SRM基础数据=====
tasks.tms_to_srm_basic_task = function ($, taskContext, args) {
  logger.info("=========同步基础数据数据=============");//eq("code","VMR")
     //查询仓库(warehouse)、库位(warehouse_location)、库区(warehouse_area)、交通港(port)、运输地点(transportation)
     var lcoationList =$.queryService.select("md_location").ne("srm_status","Y")
           .in("type", "warehouse,warehouse_location,warehouse_area,port,transportation").find(1, 100);
     //查询承运商信息,不等于已推送的数据
     //var carrierList =$.queryService.select("md_party").ne("srm_status","Y").eq("type", "carrier").find(1, 100);
     var carrierList=common.arrayList();//承运商list
    logger.info("lcoationList=="+lcoationList.size())
    logger.info("carrierList=="+carrierList.size())
     common.srm_all_basic_message($, lcoationList, carrierList);
}
tasks.tms_to_srm_basic_task.transaction = true;



//接口按钮
actions.srm_basic_message_interface_ac = function($, namespace, request, response) {
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var lcoationList=common.arrayList();//仓库交通岗按钮
    var carrierList=common.arrayList();//承运商list
    rows.forEach(function(row){
            if(row.type=="carrier"){
                carrierList.add(row) 
            }
            if(row.type=="warehouse" || row.type=="warehouse_location" 
                || row.type=="warehouse_area" || row.type=="port" || row.type=="transportation"){
                    lcoationList.add(row) 
               }
    })
    //===循环处理车次信息====
    common.srm_all_basic_message($, lcoationList, carrierList);
  }
  